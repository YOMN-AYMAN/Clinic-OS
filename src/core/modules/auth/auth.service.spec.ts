jest.mock('@nestjs/mongoose', () => ({
  InjectModel: () => () => undefined,
  Prop: () => () => undefined,
  Schema: () => () => undefined,
  SchemaFactory: { createForClass: () => ({ index: jest.fn() }) },
}));

jest.mock('@nestjs/jwt', () => ({
  JwtService: jest.fn(),
}));

import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Types } from 'mongoose';
import { AuthService } from './auth.service';
import { UserRole } from '../../enums';
import type { UserDocument } from '../../models/user.model';

describe('AuthService role switching', () => {
  const clinicId = new Types.ObjectId();

  function createService() {
    const userModel = {
      findById: jest.fn(),
      exists: jest.fn(),
    };
    const mailService = { sendOtpEmail: jest.fn() };
    const jwtService = { sign: jest.fn().mockReturnValue('new-jwt-token') };
    const clinicSettingsService = {
      createClinic: jest.fn().mockResolvedValue({ _id: clinicId }),
    };

    const service = new AuthService(
      userModel as never,
      mailService,
      jwtService as never,
      clinicSettingsService as never,
    );
    return { service, userModel, jwtService, clinicSettingsService };
  }

  it('allows switching own role when no other doctor manages the clinic and issues a new token', async () => {
    const { service, userModel, jwtService } = createService();
    const userDoc = {
      _id: new Types.ObjectId(),
      name: 'Dr. Ali',
      email: 'ali@example.com',
      role: UserRole.ASSISTANT,
      clinicId,
      save: jest.fn().mockResolvedValue(true),
    };

    userModel.findById.mockResolvedValue(userDoc);
    userModel.exists.mockResolvedValue(null);

    const res = await service.switchOwnRole(userDoc._id.toString(), {
      role: UserRole.DOCTOR,
      specialization: 'General',
    });

    expect(userDoc.role).toBe(UserRole.DOCTOR);
    expect(res.accessToken).toBe('new-jwt-token');
    expect(jwtService.sign).toHaveBeenCalledWith(
      expect.objectContaining({
        role: UserRole.DOCTOR,
        clinicId: clinicId.toString(),
      }),
    );
  });

  it('blocks self-escalation to DOCTOR inside a clinic managed by another doctor', async () => {
    const { service, userModel } = createService();
    const userDoc = {
      _id: new Types.ObjectId(),
      role: UserRole.ASSISTANT,
      clinicId,
    };

    userModel.findById.mockResolvedValue(userDoc);
    userModel.exists.mockResolvedValue({ _id: new Types.ObjectId() });

    await expect(
      service.switchOwnRole(userDoc._id.toString(), {
        role: UserRole.DOCTOR,
        specialization: 'Cardiology',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('requires specialization when switching to DOCTOR without an existing specialization', async () => {
    const { service, userModel } = createService();
    const userDoc = {
      _id: new Types.ObjectId(),
      role: UserRole.ASSISTANT,
    };

    userModel.findById.mockResolvedValue(userDoc);

    await expect(
      service.switchOwnRole(userDoc._id.toString(), {
        role: UserRole.DOCTOR,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('allows a clinic doctor to update a team member role and returns a fresh token', async () => {
    const { service, userModel } = createService();
    const actor = {
      _id: new Types.ObjectId(),
      role: UserRole.DOCTOR,
      clinicId,
    } as unknown as UserDocument;
    const targetUser = {
      _id: new Types.ObjectId(),
      name: 'Sara',
      email: 'sara@example.com',
      role: UserRole.ASSISTANT,
      clinicId,
      save: jest.fn().mockResolvedValue(true),
    };

    userModel.findById.mockResolvedValue(targetUser);

    const res = await service.updateUserRole(actor, targetUser._id.toString(), {
      role: UserRole.RECEPTIONIST,
    });

    expect(targetUser.role).toBe(UserRole.RECEPTIONIST);
    expect(res.accessToken).toBe('new-jwt-token');
  });
});
