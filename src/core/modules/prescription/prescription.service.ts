import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  Prescription,
  PrescriptionDocument,
} from '../../models/prescription.model';
import { Medication, MedicationDocument } from '../../models/medication.model';
import { UserDocument } from '../../models/user.model';
import { ClinicSettingsService } from '../settings/settings.service';
import { resolveCountryCode } from '../../utils/country-config';
import {
  CreatePrescriptionDto,
  UpdatePrescriptionDto,
} from './dto/prescription.dto';

@Injectable()
export class PrescriptionService {
  constructor(
    @InjectModel(Prescription.name)
    private prescriptionModel: Model<PrescriptionDocument>,
    @InjectModel(Medication.name)
    private medicationModel: Model<MedicationDocument>,
    private clinicSettingsService: ClinicSettingsService,
  ) {}

  private async resolveItems(
    items: CreatePrescriptionDto['items'],
    user?: UserDocument,
  ) {
    let marketCountry = resolveCountryCode(user?.country);
    if (user?.clinicId) {
      const clinic = await this.clinicSettingsService.findById(
        user.clinicId.toString(),
      );
      if (clinic?.country) {
        marketCountry = resolveCountryCode(clinic.country);
      }
    }

    return Promise.all(
      items.map(async (item) => {
        if (item.medicationId) {
          const med = await this.medicationModel
            .findById(item.medicationId)
            .exec();
          if (!med) {
            throw new NotFoundException(
              `الدواء غير موجود (${item.medicationId})`,
            );
          }
          const localizedName =
            item.medicineName?.trim() ||
            med.localNames?.[marketCountry] ||
            med.name;
          return {
            ...item,
            medicationId: new Types.ObjectId(item.medicationId),
            medicineName: localizedName,
          };
        }

        if (!item.medicineName?.trim()) {
          throw new BadRequestException('اسم الدواء مطلوب');
        }
        return {
          ...item,
          medicineName: item.medicineName.trim(),
        };
      }),
    );
  }

  async create(
    createDto: CreatePrescriptionDto,
    user?: UserDocument,
  ): Promise<Prescription> {
    const existingPrescription = await this.prescriptionModel.findOne({
      visitId: new Types.ObjectId(createDto.visitId),
    });

    if (existingPrescription) {
      throw new ConflictException('توجد روشطة طبية مسجلة مسبقاً لهذا الكشف');
    }

    const resolvedItems = await this.resolveItems(createDto.items, user);

    const newPrescription = new this.prescriptionModel({
      ...createDto,
      items: resolvedItems,
      visitId: new Types.ObjectId(createDto.visitId),
    });

    return newPrescription.save();
  }

  async findAll(): Promise<Prescription[]> {
    return this.prescriptionModel
      .find()
      .populate({
        path: 'visitId',
        populate: [
          { path: 'patientId', select: 'name phone' },
          { path: 'doctorId', select: 'name specialization' },
        ],
      })
      .sort({ createdAt: -1 })
      .exec();
  }

  async findById(id: string): Promise<Prescription> {
    const prescription = await this.prescriptionModel
      .findById(id)
      .populate({
        path: 'visitId',
        populate: [
          { path: 'patientId', select: 'name phone' },
          { path: 'doctorId', select: 'name specialization' },
        ],
      })
      .exec();

    if (!prescription) {
      throw new NotFoundException('الروشتة الطبية غير موجودة');
    }
    return prescription;
  }

  async update(
    id: string,
    updateDto: UpdatePrescriptionDto,
    user?: UserDocument,
  ): Promise<Prescription> {
    const payload: Record<string, unknown> = { ...updateDto };
    if (updateDto.items) {
      payload.items = await this.resolveItems(updateDto.items, user);
    }

    const updated = await this.prescriptionModel
      .findByIdAndUpdate(id, payload, { new: true })
      .exec();

    if (!updated) {
      throw new NotFoundException('الروشتة المراد تحديثها غير موجودة');
    }
    return updated;
  }

  async remove(id: string): Promise<{ message: string }> {
    const deleted = await this.prescriptionModel.findByIdAndDelete(id).exec();
    if (!deleted) {
      throw new NotFoundException('الروشتة المراد حذفها غير موجودة');
    }
    return { message: 'تم حذف الروشتة الطبية بنجاح' };
  }
}
