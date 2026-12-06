import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { Transform } from 'class-transformer';
import { UserRole } from '../../../enums';

export class UpdateUserRoleDto {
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
}
