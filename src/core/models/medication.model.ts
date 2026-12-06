import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type MedicationDocument = Medication & Document;

@Schema({ timestamps: true })
export class Medication {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ trim: true })
  genericName?: string;

  @Prop({ type: Object, default: {} })
  localNames: Record<string, string>;

  @Prop({ trim: true })
  country?: string;

  @Prop({ trim: true })
  dosageForm?: string;

  @Prop({ trim: true })
  defaultDose?: string;

  @Prop({ trim: true })
  defaultFrequency?: string;

  @Prop({ trim: true })
  defaultDuration?: string;

  @Prop({ trim: true })
  description?: string;

  @Prop({ type: Types.ObjectId, ref: 'ClinicSettings', index: true })
  clinicId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy?: Types.ObjectId;

  @Prop({ default: true })
  isActive: boolean;
}

export const MedicationSchema = SchemaFactory.createForClass(Medication);
