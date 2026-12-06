jest.mock('@nestjs/mongoose', () => ({
  InjectModel: () => () => undefined,
  Prop: () => () => undefined,
  Schema: () => () => undefined,
  SchemaFactory: { createForClass: () => ({ index: jest.fn() }) },
}));

import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Types } from 'mongoose';
import { PatientService } from './patient.service';
import type { UserDocument } from '../../models/user.model';
import { Gender } from '../../enums';

describe('PatientService', () => {
  const clinicId = new Types.ObjectId();
  const otherClinicId = new Types.ObjectId();

  function createService() {
    const patientModel = {
      findOne: jest.fn(),
      find: jest.fn(),
      findById: jest.fn(),
      findByIdAndUpdate: jest.fn(),
      findByIdAndDelete: jest.fn(),
    };
    const visitModel = {
      distinct: jest.fn(),
    };
    const clinicSettingsService = {
      findById: jest.fn().mockResolvedValue({
        _id: clinicId,
        phoneCode: '+212',
      }),
    };

    const service = new PatientService(
      patientModel as never,
      visitModel as never,
      clinicSettingsService as never,
    );

    return { service, patientModel, visitModel, clinicSettingsService };
  }

  it('computes full-day 00:00:00.000 to 23:59:59.999 bounds for YYYY-MM-DD and day/month/year', () => {
    const { service } = createService();

    const byIso = service.resolveVisitDateRange({ date: '2026-12-06' });
    expect(byIso?.date).toBe('2026-12-06');
    expect(byIso?.startOfDay.toISOString()).toBe('2026-12-06T00:00:00.000Z');
    expect(byIso?.endOfDay.toISOString()).toBe('2026-12-06T23:59:59.999Z');

    const byParts = service.resolveVisitDateRange({
      day: '6',
      month: '12',
      year: '2026',
      tzOffset: '60',
    });
    expect(byParts?.date).toBe('2026-12-06');
    expect(byParts?.startOfDay.toISOString()).toBe('2026-12-05T23:00:00.000Z');
    expect(byParts?.endOfDay.toISOString()).toBe('2026-12-06T22:59:59.999Z');
  });

  it('rejects invalid calendar dates like Feb 30', () => {
    const { service } = createService();
    expect(() =>
      service.resolveVisitDateRange({ day: '30', month: '2', year: '2026' }),
    ).toThrow(BadRequestException);
  });

  it('records change history and normalizes phone when updating a patient', async () => {
    const { service, patientModel } = createService();
    const patientId = new Types.ObjectId().toString();
    const userId = new Types.ObjectId();

    patientModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        _id: patientId,
        clinicId,
        name: 'Ahmed',
        phone: '+212611111111',
        age: 30,
        gender: Gender.MALE,
      }),
    });
    patientModel.findOne.mockResolvedValue(null);
    patientModel.findByIdAndUpdate.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        _id: patientId,
        phone: '+212622222222',
      }),
    });

    await service.updatePatient(patientId, { phone: '0622222222' }, {
      _id: userId,
      clinicId,
    } as unknown as UserDocument);

    const mockCalls = patientModel.findByIdAndUpdate.mock.calls as [
      string,
      {
        $set: { phone: string };
        $push: { updateHistory: { changes: Record<string, unknown> } };
      },
    ][];
    const updateArg = mockCalls[0][1];
    expect(updateArg.$set.phone).toBe('+212622222222');
    expect(updateArg.$push.updateHistory.changes.phone).toEqual({
      oldValue: '+212611111111',
      newValue: '+212622222222',
    });
  });

  it('forbids accessing a patient belonging to another clinic', async () => {
    const { service, patientModel } = createService();
    const patientId = new Types.ObjectId().toString();

    patientModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        _id: patientId,
        clinicId: otherClinicId,
      }),
    });

    await expect(
      service.findById(patientId, { clinicId } as unknown as UserDocument),
    ).rejects.toThrow(ForbiddenException);
  });
});
