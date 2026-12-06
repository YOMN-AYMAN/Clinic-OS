import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { AppLanguage, CountryCode, UserRole } from '../enums';

export type UserDocument = User & Document;

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true, unique: true, lowercase: true })
  email: string;

  @Prop({ required: true })
  passwordHash: string;

  @Prop({
    required: true,
    enum: Object.values(UserRole),
  })
  role: UserRole;

  @Prop()
  photo: string;

  @Prop({
    required: function (this: UserDocument) {
      return this.role === UserRole.DOCTOR;
    },
  })
  specialization?: string;

  @Prop({ type: Types.ObjectId, ref: 'ClinicSettings', index: true })
  clinicId?: Types.ObjectId;

  @Prop({ trim: true, default: CountryCode.MA })
  country?: string;

  @Prop({
    enum: Object.values(AppLanguage),
    default: AppLanguage.FR,
  })
  language?: AppLanguage;

  @Prop({ trim: true, default: 'MAD' })
  currency?: string;

  @Prop({ trim: true, default: '+212' })
  phoneCode?: string;

  @Prop({ trim: true })
  phone?: string;

  @Prop({ default: true })
  isActive: boolean;

  @Prop({ default: false })
  isVerified: boolean;

  @Prop()
  otp?: string;

  @Prop()
  otpExpires?: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);
