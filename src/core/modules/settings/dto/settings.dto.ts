import { IsString, IsOptional, IsEmail, IsEnum } from 'class-validator';
import { AppLanguage, SubscriptionPlan } from '../../../enums';

export class UpdateClinicSettingsDto {
  @IsString()
  @IsOptional()
  clinicName?: string;

  @IsString()
  @IsOptional()
  phone?: string;

  @IsString()
  @IsOptional()
  address?: string;

  @IsEmail({}, { message: 'البريد الإلكتروني غير صالح' })
  @IsOptional()
  email?: string;

  @IsString()
  @IsOptional()
  workingHours?: string;

  @IsString()
  @IsOptional()
  country?: string;

  @IsEnum(AppLanguage, { message: 'اللغة المدعومة هي: fr, ar, en' })
  @IsOptional()
  language?: AppLanguage;

  @IsString()
  @IsOptional()
  currency?: string;

  @IsString()
  @IsOptional()
  phoneCode?: string;

  @IsString()
  @IsOptional()
  timezone?: string;

  @IsEnum(SubscriptionPlan, {
    message: 'الباقة يجب أن تكون: free, basic, pro, enterprise',
  })
  @IsOptional()
  subscriptionPlan?: SubscriptionPlan;
}
