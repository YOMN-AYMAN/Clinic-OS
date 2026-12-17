import {
  IsBoolean,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';
import { PartialType } from '@nestjs/mapped-types';
import { PaginationQueryDto } from '../../../utils/pagination-query.dto';

export class CreateMedicationDto {
  @IsNotEmpty({ message: 'اسم الدواء مطلوب' })
  @IsString({ message: 'اسم الدواء يجب أن يكون نصاً' })
  name: string;

  @IsOptional()
  @IsString({ message: 'الاسم العلمي يجب أن يكون نصاً' })
  genericName?: string;

  @IsOptional()
  @IsObject({
    message: 'الأسماء المحلية يجب أن تكون كائناً (مثل { MA: "..." })',
  })
  localNames?: Record<string, string>;

  @IsOptional()
  @IsString({ message: 'الدولة يجب أن تكون نصاً' })
  country?: string;

  @IsOptional()
  @IsString({ message: 'الشكل الدوائي يجب أن يكون نصاً' })
  dosageForm?: string;

  @IsOptional()
  @IsString({ message: 'الجرعة الافتراضية يجب أن تكون نصاً' })
  defaultDose?: string;

  @IsOptional()
  @IsString({ message: 'تكرار الجرعة الافتراضي يجب أن يكون نصاً' })
  defaultFrequency?: string;

  @IsOptional()
  @IsString({ message: 'مدة العلاج الافتراضية يجب أن تكون نصاً' })
  defaultDuration?: string;

  @IsOptional()
  @IsString({ message: 'الوصف يجب أن يكون نصاً' })
  description?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateMedicationDto extends PartialType(CreateMedicationDto) {}

export class UpdateMedicationLocalNameDto {
  @IsNotEmpty({ message: 'كود أو اسم الدولة مطلوب' })
  @IsString({ message: 'الدولة يجب أن تكون نصاً' })
  country: string;

  @IsNotEmpty({ message: 'الاسم المحلي للدواء مطلوب' })
  @IsString({ message: 'الاسم المحلي للدواء يجب أن يكون نصاً' })
  localName: string;
}

export class MedicationQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  genericName?: string;

  @IsOptional()
  @IsString()
  country?: string;

  @IsOptional()
  @IsString()
  dosageForm?: string;

  @IsOptional()
  isActive?: unknown;
}
