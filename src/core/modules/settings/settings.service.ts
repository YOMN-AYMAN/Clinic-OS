import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  ClinicSettings,
  ClinicSettingsDocument,
} from '../../models/settings.model';
import { UpdateClinicSettingsDto } from './dto/settings.dto';
import {
  COUNTRY_CONFIGS,
  normalizePhoneNumber,
  resolveCountrySettings,
} from '../../utils/country-config';
import { AppLanguage, SubscriptionPlan } from '../../enums';

@Injectable()
export class ClinicSettingsService {
  constructor(
    @InjectModel(ClinicSettings.name)
    private clinicSettingsModel: Model<ClinicSettingsDocument>,
  ) {}

  getSupportedCountries() {
    return Object.values(COUNTRY_CONFIGS);
  }

  async createClinic(data: {
    clinicName?: string;
    country?: string;
    language?: AppLanguage;
    currency?: string;
    phoneCode?: string;
    timezone?: string;
    phone?: string;
    email?: string;
    ownerId?: string;
  }): Promise<ClinicSettingsDocument> {
    const locale = resolveCountrySettings({
      country: data.country,
      language: data.language,
      currency: data.currency,
      phoneCode: data.phoneCode,
      timezone: data.timezone,
    });

    const clinic = new this.clinicSettingsModel({
      clinicName: data.clinicName || 'عيادة الشفاء',
      email: data.email,
      phone: data.phone
        ? normalizePhoneNumber(data.phone, locale.phoneCode)
        : undefined,
      country: locale.country,
      language: locale.language,
      currency: locale.currency,
      phoneCode: locale.phoneCode,
      timezone: locale.timezone,
      subscriptionPlan: SubscriptionPlan.PRO,
      ...(data.ownerId && Types.ObjectId.isValid(data.ownerId)
        ? { ownerId: new Types.ObjectId(data.ownerId) }
        : {}),
    });

    return clinic.save();
  }

  async findById(clinicId: string): Promise<ClinicSettingsDocument | null> {
    if (!Types.ObjectId.isValid(clinicId)) {
      return null;
    }
    return this.clinicSettingsModel.findById(clinicId).exec();
  }

  async getSettings(clinicId?: string): Promise<ClinicSettingsDocument> {
    let settings: ClinicSettingsDocument | null = null;

    if (clinicId) {
      settings = await this.findById(clinicId);
      if (!settings) {
        throw new NotFoundException('إعدادات العيادة غير موجودة');
      }
      return settings;
    }

    settings = await this.clinicSettingsModel.findOne().exec();
    if (!settings) {
      const defaults = resolveCountrySettings();
      settings = await this.clinicSettingsModel.create({
        clinicName: 'عيادة الشفاء',
        phone: normalizePhoneNumber('0600000000', defaults.phoneCode),
        address: 'الدار البيضاء، المغرب',
        country: defaults.country,
        language: defaults.language,
        currency: defaults.currency,
        phoneCode: defaults.phoneCode,
        timezone: defaults.timezone,
        subscriptionPlan: SubscriptionPlan.PRO,
      });
    }
    return settings;
  }

  async updateSettings(
    updateDto: UpdateClinicSettingsDto,
    clinicId?: string,
  ): Promise<ClinicSettingsDocument> {
    const settings = clinicId
      ? await this.findById(clinicId)
      : await this.clinicSettingsModel.findOne().exec();

    const localeUpdates = updateDto.country
      ? resolveCountrySettings({
          country: updateDto.country,
          language: updateDto.language,
          currency: updateDto.currency,
          phoneCode: updateDto.phoneCode,
          timezone: updateDto.timezone,
        })
      : {
          country: settings?.country,
          language: updateDto.language ?? settings?.language ?? AppLanguage.FR,
          currency:
            updateDto.currency?.trim().toUpperCase() ?? settings?.currency,
          phoneCode: updateDto.phoneCode ?? settings?.phoneCode ?? '+212',
          timezone: updateDto.timezone ?? settings?.timezone,
        };

    const effectivePhoneCode = localeUpdates.phoneCode || '+212';
    const normalizedPhone = updateDto.phone
      ? normalizePhoneNumber(updateDto.phone, effectivePhoneCode)
      : undefined;

    if (!settings) {
      const created = new this.clinicSettingsModel({
        ...updateDto,
        ...localeUpdates,
        ...(normalizedPhone ? { phone: normalizedPhone } : {}),
      });
      return created.save();
    }

    Object.assign(settings, {
      ...updateDto,
      ...localeUpdates,
      ...(normalizedPhone !== undefined ? { phone: normalizedPhone } : {}),
    });
    return settings.save();
  }
}
