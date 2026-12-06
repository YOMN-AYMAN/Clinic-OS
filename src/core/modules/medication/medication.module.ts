import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Medication, MedicationSchema } from '../../models/medication.model';
import { MedicationController } from './medication.controller';
import { MedicationService } from './medication.service';
import { SettingsModule } from '../settings/settings.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Medication.name, schema: MedicationSchema },
    ]),
    SettingsModule,
  ],
  controllers: [MedicationController],
  providers: [MedicationService],
  exports: [MedicationService, MongooseModule],
})
export class MedicationModule {}
