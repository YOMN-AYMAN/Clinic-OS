import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { AppLanguage, CountryCode, SubscriptionPlan } from '../enums';

export type ClinicSettingsDocument = ClinicSettings & Document;

@Schema({ timestamps: true })
export class ClinicSettings {
  @Prop({ required: true, trim: true, default: 'عيادة الشفاء' })
  clinicName: string;

  @Prop({ trim: true })
  phone?: string;

  @Prop({ trim: true })
  address?: string;

  @Prop({ trim: true })
  email?: string;

  @Prop({ trim: true })
  workingHours?: string;

  @Prop({ trim: true, default: CountryCode.MA })
  country: string;

  @Prop({
    enum: Object.values(AppLanguage),
    default: AppLanguage.FR,
  })
  language: AppLanguage;

  @Prop({ trim: true, default: 'MAD' })
  currency: string;

  @Prop({ trim: true, default: '+212' })
  phoneCode: string;

  @Prop({ trim: true, default: 'Africa/Casablanca' })
  timezone: string;

  @Prop({
    enum: Object.values(SubscriptionPlan),
    default: SubscriptionPlan.PRO,
  })
  subscriptionPlan: SubscriptionPlan;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  ownerId?: Types.ObjectId;
}

export const ClinicSettingsSchema =
  SchemaFactory.createForClass(ClinicSettings);
