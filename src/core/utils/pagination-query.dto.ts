import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class PaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'رقم الصفحة (page) يجب أن يكون رقماً صحيحاً' })
  @Min(1, { message: 'رقم الصفحة (page) يجب أن يكون 1 على الأقل' })
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'عدد العناصر (limit) يجب أن يكون رقماً صحيحاً موجباً' })
  @Min(1, { message: 'عدد العناصر (limit) يجب أن يكون 1 على الأقل' })
  @Max(100, { message: 'الحد الأقصى لعدد العناصر (limit) هو 100' })
  limit?: number;

  @IsOptional()
  @IsString({ message: 'معامل الترتيب (sort) يجب أن يكون نصاً' })
  sort?: string;

  @IsOptional()
  @IsString({ message: 'معامل الحقول (fields) يجب أن يكون نصاً' })
  fields?: string;

  @IsOptional()
  @IsString({ message: 'كلمة البحث (search) يجب أن تكون نصاً' })
  search?: string;
}
