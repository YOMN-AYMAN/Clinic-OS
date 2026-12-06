import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { User, UserDocument } from '../../models/user.model';
import { MailService } from '../../utils/mail.service';
import { AppLanguage, UserRole } from '../../enums';
import { ClinicSettingsService } from '../settings/settings.service';
import {
  COUNTRY_CONFIGS,
  normalizePhoneNumber,
  resolveCountrySettings,
} from '../../utils/country-config';
import { UpdateUserRoleDto } from './dto/update-role.dto';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private mailService: MailService,
    private jwtService: JwtService,
    private clinicSettingsService: ClinicSettingsService,
  ) {}

  private signToken(user: UserDocument): string {
    const payload = {
      sub: user._id,
      email: user.email,
      role: user.role,
      clinicId: user.clinicId?.toString(),
    };
    return this.jwtService.sign(payload);
  }

  private sanitizeUser(user: UserDocument) {
    return {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      photo: user.photo,
      specialization: user.specialization,
      clinicId: user.clinicId,
      country: user.country,
      language: user.language,
      currency: user.currency,
      phoneCode: user.phoneCode,
      phone: user.phone,
    };
  }

  getSupportedCountries() {
    return Object.values(COUNTRY_CONFIGS);
  }

  async signup(dto: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    specialization?: string;
    photo?: string;
    clinicId?: string;
    clinicName?: string;
    country?: string;
    language?: AppLanguage;
    currency?: string;
    phoneCode?: string;
    phone?: string;
  }) {
    if (dto.role === UserRole.DOCTOR && !dto.specialization) {
      throw new BadRequestException('التخصص مطلوب للطبيب');
    }

    const existingUser = await this.userModel.findOne({ email: dto.email });
    if (existingUser) {
      throw new BadRequestException('البريد الإلكتروني مستخدم بالفعل');
    }

    let resolvedClinicId: Types.ObjectId | undefined;
    let locale = resolveCountrySettings({
      country: dto.country,
      language: dto.language,
      currency: dto.currency,
      phoneCode: dto.phoneCode,
    });

    if (dto.clinicId) {
      const clinic = await this.clinicSettingsService.findById(dto.clinicId);
      if (!clinic) {
        throw new NotFoundException('العيادة المحددة غير موجودة');
      }
      resolvedClinicId = clinic._id;
      locale = resolveCountrySettings({
        country: dto.country ?? clinic.country,
        language: dto.language ?? clinic.language,
        currency: dto.currency ?? clinic.currency,
        phoneCode: dto.phoneCode ?? clinic.phoneCode,
        timezone: clinic.timezone,
      });
    } else if (dto.role === UserRole.DOCTOR) {
      const createdClinic = await this.clinicSettingsService.createClinic({
        clinicName: dto.clinicName || `عيادة د. ${dto.name}`,
        country: locale.country,
        language: locale.language,
        currency: locale.currency,
        phoneCode: locale.phoneCode,
        timezone: locale.timezone,
        phone: dto.phone,
        email: dto.email,
      });
      resolvedClinicId = createdClinic._id;
    }

    const normalizedPhone = dto.phone
      ? normalizePhoneNumber(dto.phone, locale.phoneCode)
      : undefined;

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(dto.password, salt);

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpires = new Date(Date.now() + 10 * 60 * 1000);

    const newUser = new this.userModel({
      name: dto.name,
      email: dto.email,
      passwordHash,
      role: dto.role,
      specialization: dto.specialization,
      photo: dto.photo,
      clinicId: resolvedClinicId,
      country: locale.country,
      language: locale.language,
      currency: locale.currency,
      phoneCode: locale.phoneCode,
      phone: normalizedPhone,
      otp,
      otpExpires,
      isVerified: false,
    });

    await newUser.save();

    if (dto.role === UserRole.DOCTOR && resolvedClinicId && !dto.clinicId) {
      await this.clinicSettingsService.updateSettings(
        {},
        resolvedClinicId.toString(),
      );
    }

    await this.mailService.sendOtpEmail(dto.email, otp);

    return {
      message:
        'تم إنشاء الحساب بنجاح. يرجى التحقق من بريدك الإلكتروني لإدخال كود التحقق (OTP).',
      email: dto.email,
      clinicId: newUser.clinicId,
      country: newUser.country,
      language: newUser.language,
      currency: newUser.currency,
      phoneCode: newUser.phoneCode,
    };
  }

  async verifyOtp(dto: { email: string; otp: string }) {
    const user = await this.userModel.findOne({ email: dto.email });
    if (!user) {
      throw new NotFoundException('المستخدم غير موجود');
    }

    if (user.isVerified) {
      throw new BadRequestException('الحساب مُفعل بالفعل');
    }

    if (
      user.otp !== dto.otp ||
      !user.otpExpires ||
      user.otpExpires < new Date()
    ) {
      throw new BadRequestException('كود التحقق غير صحيح أو انتهت صلاحيته');
    }

    user.isVerified = true;
    user.otp = undefined;
    user.otpExpires = undefined;
    await user.save();

    return { message: 'تم تفعيل الحساب بنجاح، يمكنك تسجيل الدخول الآن' };
  }

  async signin(dto: { email: string; password: string }) {
    const user = await this.userModel.findOne({ email: dto.email });
    if (!user) {
      throw new UnauthorizedException(
        'البريد الإلكتروني أو كلمة المرور غير صحيحة',
      );
    }

    const isMatch = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedException(
        'البريد الإلكتروني أو كلمة المرور غير صحيحة',
      );
    }

    if (!user.isVerified) {
      throw new BadRequestException(
        'الحساب غير مفعل. يرجى إدخال كود التحقق المرسل إلى بريدك الإلكتروني أولاً',
      );
    }

    if (!user.isActive) {
      throw new UnauthorizedException('هذا الحساب معطل، يرجى مراجعة المسؤول');
    }

    const token = this.signToken(user);

    return {
      message: 'تم تسجيل الدخول بنجاح',
      accessToken: token,
      user: this.sanitizeUser(user),
    };
  }

  async forgotPassword(email: string) {
    const user = await this.userModel.findOne({ email });
    if (!user) {
      throw new NotFoundException('البريد الإلكتروني غير مسجل لدينا');
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    user.otp = otp;
    user.otpExpires = new Date(Date.now() + 10 * 60 * 1000);
    await user.save();

    await this.mailService.sendOtpEmail(email, otp);

    return {
      message: 'تم إرسال كود إعادة تعيين كلمة المرور إلى بريدك الإلكتروني',
    };
  }

  async resetPassword(dto: {
    email: string;
    otp: string;
    newPassword: string;
  }) {
    const user = await this.userModel.findOne({ email: dto.email });
    if (!user) {
      throw new NotFoundException('المستخدم غير موجود');
    }

    if (
      user.otp !== dto.otp ||
      !user.otpExpires ||
      user.otpExpires < new Date()
    ) {
      throw new BadRequestException('كود التحقق غير صحيح أو انتهت صلاحيته');
    }

    const salt = await bcrypt.genSalt(10);
    user.passwordHash = await bcrypt.hash(dto.newPassword, salt);
    user.otp = undefined;
    user.otpExpires = undefined;
    await user.save();

    return { message: 'تم تغيير كلمة المرور بنجاح، يمكنك تسجيل الدخول الآن' };
  }

  async updatePhoto(userId: string, photoUrl: string) {
    const user = await this.userModel
      .findByIdAndUpdate(userId, { photo: photoUrl }, { new: true })
      .select('-passwordHash');

    if (!user) {
      throw new NotFoundException('المستخدم غير موجود');
    }

    return {
      message: 'تم تحديث الصورة الشخصية بنجاح',
      photo: user.photo,
      user,
    };
  }

  async switchOwnRole(currentUserId: string, dto: UpdateUserRoleDto) {
    const user = await this.userModel.findById(currentUserId);
    if (!user) {
      throw new NotFoundException('المستخدم غير موجود');
    }

    if (user.role !== UserRole.DOCTOR && user.clinicId) {
      const clinicDoctorExists = await this.userModel.exists({
        clinicId: user.clinicId,
        role: UserRole.DOCTOR,
        _id: { $ne: user._id },
      });

      if (clinicDoctorExists) {
        throw new ForbiddenException(
          'لا يمكنك تغيير دورك بنفسك داخل عيادة يديرها طبيب آخر، يرجى مراجعة طبيب العيادة',
        );
      }
    }

    if (
      dto.role === UserRole.DOCTOR &&
      !dto.specialization &&
      !user.specialization
    ) {
      throw new BadRequestException('التخصص مطلوب عند التحويل إلى دور طبيب');
    }

    user.role = dto.role;
    if (dto.specialization) {
      user.specialization = dto.specialization;
    }

    if (dto.role === UserRole.DOCTOR && !user.clinicId) {
      const createdClinic = await this.clinicSettingsService.createClinic({
        clinicName: `عيادة د. ${user.name}`,
        country: user.country,
        language: user.language,
        currency: user.currency,
        phoneCode: user.phoneCode,
        phone: user.phone,
        email: user.email,
        ownerId: user._id.toString(),
      });
      user.clinicId = createdClinic._id;
    }

    await user.save();

    const accessToken = this.signToken(user);
    return {
      message: 'تم تحديث الدور الوظيفي بنجاح',
      accessToken,
      user: this.sanitizeUser(user),
    };
  }

  async updateUserRole(
    actor: UserDocument,
    targetUserId: string,
    dto: UpdateUserRoleDto,
  ) {
    if (!Types.ObjectId.isValid(targetUserId)) {
      throw new BadRequestException('معرف المستخدم غير صالح');
    }

    const targetUser = await this.userModel.findById(targetUserId);
    if (!targetUser) {
      throw new NotFoundException('المستخدم غير موجود');
    }

    if (
      actor.clinicId &&
      targetUser.clinicId &&
      actor.clinicId.toString() !== targetUser.clinicId.toString()
    ) {
      throw new ForbiddenException(
        'لا يمكنك تعديل صلاحيات مستخدم ينتمي لعيادة أخرى',
      );
    }

    if (
      dto.role === UserRole.DOCTOR &&
      !dto.specialization &&
      !targetUser.specialization
    ) {
      throw new BadRequestException('التخصص مطلوب عند تعيين دور طبيب');
    }

    targetUser.role = dto.role;
    if (dto.specialization) {
      targetUser.specialization = dto.specialization;
    }
    if (actor.clinicId && !targetUser.clinicId) {
      targetUser.clinicId = actor.clinicId;
    }

    await targetUser.save();

    const accessToken = this.signToken(targetUser);
    return {
      message: 'تم تعديل دور المستخدم بنجاح',
      accessToken,
      user: this.sanitizeUser(targetUser),
    };
  }

  async getClinicUsers(actor?: UserDocument) {
    const filter = actor?.clinicId ? { clinicId: actor.clinicId } : {};
    const users = await this.userModel
      .find(filter)
      .select('-passwordHash -otp -otpExpires')
      .sort({ createdAt: -1 })
      .exec();

    return {
      count: users.length,
      users,
    };
  }

  async getAllDoctors(actor?: UserDocument) {
    const filter: Record<string, unknown> = { role: UserRole.DOCTOR };
    if (actor?.clinicId) {
      filter.clinicId = actor.clinicId;
    }

    const doctors = await this.userModel
      .find(filter)
      .select('-passwordHash -otp -otpExpires');
    return {
      count: doctors.length,
      doctors,
    };
  }
}
