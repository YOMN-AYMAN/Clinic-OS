jest.mock('@nestjs/mongoose', () => ({
  InjectModel: () => () => undefined,
  Prop: () => () => undefined,
  Schema: () => () => undefined,
  SchemaFactory: { createForClass: () => ({ index: jest.fn() }) },
}));

import { ForbiddenException } from '@nestjs/common';
import { Types } from 'mongoose';
import { MedicationService } from './medication.service';
import { CountryCode, SubscriptionPlan } from '../../enums';
import type { UserDocument } from '../../models/user.model';

describe('MedicationService', () => {
  const clinicId = new Types.ObjectId();

  function createService(plan: SubscriptionPlan = SubscriptionPlan.PRO) {
    const medicationModel = {
      findById: jest.fn(),
      findByIdAndUpdate: jest.fn(),
      countDocuments: jest.fn().mockResolvedValue(0),
    };
    const clinicSettingsService = {
      findById: jest.fn().mockResolvedValue({
        _id: clinicId,
        country: CountryCode.MA,
        subscriptionPlan: plan,
      }),
    };

    const service = new MedicationService(
      medicationModel as never,
      clinicSettingsService as never,
    );

    return { service, medicationModel, clinicSettingsService };
  }

  it('forbids local-market medication customization on FREE subscription plan', async () => {
    const { service, medicationModel } = createService(SubscriptionPlan.FREE);
    const medId = new Types.ObjectId().toString();

    medicationModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        _id: medId,
        clinicId,
        name: 'Paracetamol',
        localNames: {},
      }),
    });

    await expect(
      service.updateLocalName(medId, { country: 'EG', localName: 'Panadol' }, {
        clinicId,
      } as unknown as UserDocument),
    ).rejects.toThrow(ForbiddenException);
  });

  it('updates local market name for Morocco/Egypt on PRO subscription plan', async () => {
    const { service, medicationModel } = createService(SubscriptionPlan.PRO);
    const medId = new Types.ObjectId().toString();

    medicationModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        _id: medId,
        clinicId,
        name: 'Paracetamol',
        localNames: { MA: 'Doliprane 1000' },
      }),
    });
    medicationModel.findByIdAndUpdate.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        _id: medId,
        name: 'Paracetamol',
        localNames: { MA: 'Doliprane 1000', EG: 'Panadol Extra' },
      }),
    });

    const updated = await service.updateLocalName(
      medId,
      { country: 'مصر', localName: 'Panadol Extra' },
      { clinicId } as unknown as UserDocument,
    );

    expect(updated.localNames).toEqual({
      MA: 'Doliprane 1000',
      EG: 'Panadol Extra',
    });
  });
});
