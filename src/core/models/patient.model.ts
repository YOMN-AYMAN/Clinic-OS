import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { Gender } from '../enums';

export type PatientDocument = Patient & Document;

export interface PatientUpdateHistoryEntry {
  updatedAt: Date;
  updatedBy?: Types.ObjectId;
  changes: Record<string, { oldValue: unknown; newValue: unknown }>;
}

@Schema({ timestamps: true })
export class Patient {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, trim: true })
  phone: string;

  @Prop({ required: true })
  age: number;

  @Prop({ required: true, enum: Object.values(Gender) })
  gender: Gender;

  @Prop({ trim: true })
  address?: string;

  @Prop({ trim: true })
  medicalHistory?: string;

  @Prop({ trim: true })
  allergies?: string;

  @Prop({ trim: true })
  photo?: string;

  @Prop({ trim: true })
  documents?: string;

  @Prop({ type: Types.ObjectId, ref: 'ClinicSettings', index: true })
  clinicId?: Types.ObjectId;

  @Prop({
    type: [
      {
        updatedAt: { type: Date, default: Date.now },
        updatedBy: { type: Types.ObjectId, ref: 'User' },
        changes: { type: Object, required: true },
      },
    ],
    default: [],
  })
  updateHistory?: PatientUpdateHistoryEntry[];
}

export const PatientSchema = SchemaFactory.createForClass(Patient);

PatientSchema.index(
  { clinicId: 1, phone: 1 },
  {
    unique: true,
    partialFilterExpression: { clinicId: { $exists: true } },
  },
);
