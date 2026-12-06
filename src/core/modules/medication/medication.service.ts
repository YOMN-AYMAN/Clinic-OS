import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Medication, MedicationDocument } from '../../models/medication.model';
import { UserDocument } from '../../models/user.model';
import { ClinicSettingsService } from '../settings/settings.service';
import { SubscriptionPlan } from '../../enums';
import { ApiFeatures, SearchQueryParams } from '../../utils/api-features';
import { resolveCountryCode } from '../../utils/country-config';
import {
  CreateMedicationDto,
  UpdateMedicationDto,
  UpdateMedicationLocalNameDto,
} from './dto/medication.dto';

const BASIC_PLAN_CUSTOM_MED_LIMIT = 50;

@Injectable()
export class MedicationService {
  constructor(
    @InjectModel(Medication.name)
    private medicationModel: Model<MedicationDocument>,
    private clinicSettingsService: ClinicSettingsService,
  ) {}

  private normalizeLocalNames(
    localNames?: Record<string, string>,
  ): Record<string, string> {
    if (!localNames) {
      return {};
    }
    const normalized: Record<string, string> = {};
    for (const [countryKey, label] of Object.entries(localNames)) {
      if (typeof label === 'string' && label.trim()) {
        const code = resolveCountryCode(countryKey);
        normalized[code] = label.trim();
      }
    }
    return normalized;
  }

  private async resolveClinicContext(user?: UserDocument) {
    if (user?.clinicId) {
      const clinic = await this.clinicSettingsService.findById(
        user.clinicId.toString(),
      );
      if (clinic) {
        return {
          clinicId: clinic._id,
          country: resolveCountryCode(clinic.country),
          subscriptionPlan: clinic.subscriptionPlan ?? SubscriptionPlan.PRO,
        };
      }
    }
    return {
      clinicId: user?.clinicId,
      country: resolveCountryCode(user?.country),
      subscriptionPlan: SubscriptionPlan.PRO,
    };
  }

  private async assertCanCustomizeMedications(
    user?: UserDocument,
    options: { isCreation?: boolean; isLocalization?: boolean } = {},
  ) {
    const context = await this.resolveClinicContext(user);

    if (
      context.subscriptionPlan === SubscriptionPlan.FREE &&
      (options.isLocalization || options.isCreation)
    ) {
      throw new ForbiddenException(
        'تخصيص الأدوية وأسمائها حسب السوق المحلي غير متاح في الباقة المجانية، يرجى الترقية إلى باقة Basic أو Pro أو Enterprise',
      );
    }

    if (
      context.subscriptionPlan === SubscriptionPlan.BASIC &&
      options.isCreation &&
      context.clinicId
    ) {
      const count = await this.medicationModel.countDocuments({
        clinicId: context.clinicId,
      });
      if (count >= BASIC_PLAN_CUSTOM_MED_LIMIT) {
        throw new ForbiddenException(
          `تم الوصول للحد الأقصى للأدوية المخصصة في باقة Basic (${BASIC_PLAN_CUSTOM_MED_LIMIT})، يرجى الترقية إلى باقة Pro أو Enterprise`,
        );
      }
    }

    return context;
  }

  private assertClinicAccess(med: MedicationDocument, user?: UserDocument) {
    if (
      med.clinicId &&
      user?.clinicId &&
      med.clinicId.toString() !== user.clinicId.toString()
    ) {
      throw new ForbiddenException(
        'ليس لديك صلاحية تعديل أو حذف دواء يتبع لعيادة أخرى',
      );
    }
  }

  async create(dto: CreateMedicationDto, user?: UserDocument) {
    const hasLocalNames =
      dto.localNames && Object.keys(dto.localNames).length > 0;
    const context = await this.assertCanCustomizeMedications(user, {
      isCreation: true,
      isLocalization: Boolean(hasLocalNames || dto.country),
    });

    const normalizedLocalNames = this.normalizeLocalNames(dto.localNames);
    const resolvedCountry = dto.country
      ? resolveCountryCode(dto.country)
      : context.country;

    if (dto.country && !normalizedLocalNames[resolvedCountry]) {
      normalizedLocalNames[resolvedCountry] = dto.name.trim();
    }

    const medication = new this.medicationModel({
      ...dto,
      country: resolvedCountry,
      localNames: normalizedLocalNames,
      ...(context.clinicId ? { clinicId: context.clinicId } : {}),
      ...(user?._id ? { createdBy: user._id } : {}),
    });

    return medication.save();
  }

  async findAll(query: SearchQueryParams = {}, user?: UserDocument) {
    const context = await this.resolveClinicContext(user);
    const baseFilter: Record<string, unknown> = {};

    if (context.clinicId) {
      baseFilter.$or = [
        { clinicId: context.clinicId },
        { clinicId: { $exists: false } },
        { clinicId: null },
      ];
    }

    const baseQuery = this.medicationModel.find(baseFilter);
    const features = new ApiFeatures<MedicationDocument>(baseQuery, query)
      .filter()
      .search(['name', 'genericName', 'description', 'country']);

    const total = await features.mongooseQuery
      .clone()
      .skip(0)
      .limit(0)
      .countDocuments();

    features.sort('name').fields().pagination();
    const medications = await features.mongooseQuery.exec();

    const localizedMedications = medications.map((med) => {
      const obj = med.toObject<Medication>();
      const localizedName = obj.localNames?.[context.country] || obj.name;
      return {
        ...obj,
        localizedName,
        marketCountry: context.country,
      };
    });

    return {
      page: features.pageNumber,
      limit: features.limitNumber,
      total,
      totalPages: Math.ceil(total / features.limitNumber) || 1,
      count: localizedMedications.length,
      marketCountry: context.country,
      medications: localizedMedications,
    };
  }

  async findById(id: string, user?: UserDocument) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('معرف الدواء غير صالح');
    }

    const medication = await this.medicationModel.findById(id).exec();
    if (!medication) {
      throw new NotFoundException('الدواء غير موجود');
    }

    this.assertClinicAccess(medication, user);
    const context = await this.resolveClinicContext(user);
    const obj = medication.toObject<Medication>();

    return {
      ...obj,
      localizedName: obj.localNames?.[context.country] || obj.name,
      marketCountry: context.country,
    };
  }

  async update(id: string, dto: UpdateMedicationDto, user?: UserDocument) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('معرف الدواء غير صالح');
    }

    const existing = await this.medicationModel.findById(id).exec();
    if (!existing) {
      throw new NotFoundException('الدواء المراد تحديثه غير موجود');
    }

    this.assertClinicAccess(existing, user);

    const isLocalizationUpdate = Boolean(
      dto.name || dto.localNames || dto.country,
    );
    const context = await this.assertCanCustomizeMedications(user, {
      isLocalization: isLocalizationUpdate,
    });

    const mergedLocalNames = {
      ...(existing.localNames || {}),
      ...this.normalizeLocalNames(dto.localNames),
    };

    const resolvedCountry = dto.country
      ? resolveCountryCode(dto.country)
      : existing.country;

    // If a clinic customizes a shared global medication (without clinicId), create a clinic-scoped override
    if (!existing.clinicId && context.clinicId) {
      const { _id: _ignoredId, ...existingData } = existing.toObject();
      void _ignoredId;
      const override = new this.medicationModel({
        ...existingData,
        ...dto,
        country: resolvedCountry,
        localNames: mergedLocalNames,
        clinicId: context.clinicId,
        createdBy: user?._id,
      });
      return override.save();
    }

    const updated = await this.medicationModel
      .findByIdAndUpdate(
        id,
        {
          $set: {
            ...dto,
            ...(resolvedCountry ? { country: resolvedCountry } : {}),
            ...(dto.localNames ? { localNames: mergedLocalNames } : {}),
          },
        },
        { new: true },
      )
      .exec();

    if (!updated) {
      throw new NotFoundException('الدواء المراد تحديثه غير موجود');
    }

    return updated;
  }

  async updateLocalName(
    id: string,
    dto: UpdateMedicationLocalNameDto,
    user?: UserDocument,
  ) {
    const countryCode = resolveCountryCode(dto.country);
    return this.update(
      id,
      {
        localNames: {
          [countryCode]: dto.localName.trim(),
        },
      },
      user,
    );
  }

  async remove(id: string, user?: UserDocument): Promise<{ message: string }> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('معرف الدواء غير صالح');
    }

    const existing = await this.medicationModel.findById(id).exec();
    if (!existing) {
      throw new NotFoundException('الدواء المراد حذفه غير موجود');
    }

    this.assertClinicAccess(existing, user);
    await this.medicationModel.findByIdAndDelete(id).exec();

    return { message: 'تم حذف الدواء بنجاح' };
  }
}
