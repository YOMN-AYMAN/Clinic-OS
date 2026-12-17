import {
  IsNotEmpty,
  IsString,
  IsNumber,
  IsEnum,
  IsOptional,
  IsMongoId,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';
import { Gender } from '../../../enums';
import { PaginationQueryDto } from '../../../utils/pagination-query.dto';
import { IsInt } from 'class-validator';

export class CreatePatientDto {
  @IsNotEmpty({ message: 'اسم المريض مطلوب' })
  @IsString({ message: 'اسم المريض يجب أن يكون نصاً' })
  name: string;

  @IsNotEmpty({ message: 'رقم الهاتف مطلوب' })
  @IsString({ message: 'رقم الهاتف يجب أن يكون نصاً' })
  phone: string;

  @IsNotEmpty({ message: 'العمر مطلوب' })
  @Type(() => Number)
  @IsNumber({}, { message: 'العمر يجب أن يكون رقماً' })
  @Min(0, { message: 'العمر غير صالح' })
  @Max(120, { message: 'العمر غير صالح' })
  age: number;

  @IsNotEmpty({ message: 'النوع مطلوب' })
  @IsEnum(Gender, { message: 'النوع يجب أن يكون ذكر أو أنثى' })
  gender: Gender;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  medicalHistory?: string;

  @IsOptional()
  @IsString()
  allergies?: string;

  @IsOptional()
  @IsString({ message: 'مسار أو اسم صورة المريض يجب أن يكون نصاً' })
  photo?: string;

  @IsOptional()
  @IsString({ message: 'مسار أو اسم المستند يجب أن يكون نصاً' })
  documents?: string;

  @IsOptional()
  @IsMongoId({ message: 'معرف العيادة غير صالح' })
  clinicId?: string;
}

export class UpdatePatientDto {
  @IsOptional()
  @IsString({ message: 'اسم المريض يجب أن يكون نصاً' })
  name?: string;

  @IsOptional()
  @IsString({ message: 'رقم الهاتف يجب أن يكون نصاً' })
  phone?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'العمر يجب أن يكون رقماً' })
  @Min(0, { message: 'العمر غير صالح' })
  @Max(120, { message: 'العمر غير صالح' })
  age?: number;

  @IsOptional()
  @IsEnum(Gender, { message: 'النوع يجب أن يكون ذكر أو أنثى' })
  gender?: Gender;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  medicalHistory?: string;

  @IsOptional()
  @IsString()
  allergies?: string;

  @IsOptional()
  @IsString({ message: 'مسار أو اسم صورة المريض يجب أن يكون نصاً' })
  photo?: string;

  @IsOptional()
  @IsString({ message: 'مسار أو اسم المستند يجب أن يكون نصاً' })
  documents?: string;
}

export class PatientQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString({ message: 'التاريخ (date) يجب أن يكون نصاً بصيغة YYYY-MM-DD' })
  date?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'اليوم (day) يجب أن يكون رقماً صحيحاً' })
  @Min(1, { message: 'اليوم (day) يجب أن يكون بين 1 و 31' })
  @Max(31, { message: 'اليوم (day) يجب أن يكون بين 1 و 31' })
  day?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'الشهر (month) يجب أن يكون رقماً صحيحاً' })
  @Min(1, { message: 'الشهر (month) يجب أن يكون بين 1 و 12' })
  @Max(12, { message: 'الشهر (month) يجب أن يكون بين 1 و 12' })
  month?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'السنة (year) يجب أن تكون رقماً صحيحاً' })
  @Min(1900, { message: 'السنة (year) غير صالحة' })
  year?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'فرق التوقيت (tzOffset) يجب أن يكون رقماً' })
  tzOffset?: number;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  gender?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  age?: unknown;
}
