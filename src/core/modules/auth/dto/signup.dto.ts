import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MinLength,
  IsEnum,
  IsOptional,
  IsMongoId,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { AppLanguage, UserRole } from '../../../enums';

export class SignupDto {
  @IsNotEmpty({ message: 'الاسم مطلوب' })
  @IsString({ message: 'الاسم يجب أن يكون نصاً' })
  name: string;

  @IsNotEmpty({ message: 'البريد الإلكتروني مطلوب' })
  @IsEmail({}, { message: 'البريد الإلكتروني غير صالح' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toLowerCase().trim() : value,
  )
  email: string;

  @IsNotEmpty({ message: 'كلمة المرور مطلوبة' })
  @MinLength(6, { message: 'كلمة المرور يجب ألا تقل عن 6 أحرف أو أرقام' })
  @IsString()
  password: string;

  @IsNotEmpty({ message: 'الدور الوظيفي مطلوب' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsEnum(UserRole, {
    message:
      'الدور الوظيفي غير صالح، يجب أن يكون طبيب أو موظف استقبال أو مساعد',
  })
  role: UserRole;

  @IsOptional()
  @IsString({ message: 'التخصص يجب أن يكون نصاً' })
  specialization?: string;

  @IsOptional()
  @IsString({ message: 'مسار أو اسم الصورة يجب أن يكون نصاً' })
  photo?: string;

  @IsOptional()
  @IsString({ message: 'مسار أو اسم الصورة الرمزية يجب أن يكون نصاً' })
  avatar?: string;

  @IsOptional()
  @IsMongoId({ message: 'معرف العيادة غير صالح' })
  clinicId?: string;

  @IsOptional()
  @IsString({ message: 'اسم العيادة يجب أن يكون نصاً' })
  clinicName?: string;

  @IsOptional()
  @IsString({ message: 'الدولة يجب أن تكون نصاً' })
  country?: string;

  @IsOptional()
  @IsEnum(AppLanguage, { message: 'اللغة المدعومة هي: fr, ar, en' })
  language?: AppLanguage;

  @IsOptional()
  @IsString({ message: 'العملة يجب أن تكون نصاً' })
  currency?: string;

  @IsOptional()
  @IsString({ message: 'كود الهاتف يجب أن يكون نصاً' })
  phoneCode?: string;

  @IsOptional()
  @IsString({ message: 'رقم الهاتف يجب أن يكون نصاً' })
  phone?: string;
}
