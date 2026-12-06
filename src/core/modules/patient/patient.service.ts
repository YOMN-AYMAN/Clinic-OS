import {
  Injectable,
  ConflictException,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  Patient,
  PatientDocument,
  PatientUpdateHistoryEntry,
} from '../../models/patient.model';
import { Visit, VisitDocument } from '../../models/visit.model';
import { UserDocument } from '../../models/user.model';
import { CreatePatientDto, UpdatePatientDto } from './dto/patient.dto';
import { ClinicSettingsService } from '../settings/settings.service';
import { normalizePhoneNumber } from '../../utils/country-config';
import { ApiFeatures, SearchQueryParams } from '../../utils/api-features';

export interface DateRangeFilter {
  date: string;
  startOfDay: Date;
  endOfDay: Date;
  tzOffsetMinutes: number;
}

@Injectable()
export class PatientService {
  constructor(
    @InjectModel(Patient.name) private patientModel: Model<PatientDocument>,
    @InjectModel(Visit.name) private visitModel: Model<VisitDocument>,
    private clinicSettingsService: ClinicSettingsService,
  ) {}

  private async resolvePhoneCode(
    user?: UserDocument,
    explicitClinicId?: string,
  ): Promise<string> {
    const clinicId = explicitClinicId || user?.clinicId?.toString();
    if (clinicId) {
      const clinic = await this.clinicSettingsService.findById(clinicId);
      if (clinic?.phoneCode) {
        return clinic.phoneCode;
      }
    }
    return user?.phoneCode || '+212';
  }

  private assertClinicAccess(patient: PatientDocument, user?: UserDocument) {
    if (
      user?.clinicId &&
      patient.clinicId &&
      patient.clinicId.toString() !== user.clinicId.toString()
    ) {
      throw new ForbiddenException(
        'ليس لديك صلاحية الوصول إلى سجل مريض يتبع لعيادة أخرى',
      );
    }
  }

  resolveVisitDateRange(query: SearchQueryParams): DateRangeFilter | null {
    const rawDate = typeof query.date === 'string' ? query.date.trim() : '';
    const hasDay = query.day !== undefined && query.day !== '';
    const hasMonth = query.month !== undefined && query.month !== '';
    const hasYear = query.year !== undefined && query.year !== '';

    if (!rawDate && !hasDay && !hasMonth && !hasYear) {
      return null;
    }

    let year: number;
    let month: number;
    let day: number;

    if (rawDate) {
      const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(rawDate);
      if (!match) {
        throw new BadRequestException(
          'صيغة التاريخ غير صالحة، استخدم YYYY-MM-DD أو day/month/year',
        );
      }
      year = Number(match[1]);
      month = Number(match[2]);
      day = Number(match[3]);
    } else {
      if (!hasDay || !hasMonth || !hasYear) {
        throw new BadRequestException(
          'يرجى إرسال اليوم والشهر والسنة معاً (day, month, year)',
        );
      }
      year = Number(query.year);
      month = Number(query.month);
      day = Number(query.day);
    }

    if (
      !Number.isInteger(year) ||
      !Number.isInteger(month) ||
      !Number.isInteger(day) ||
      month < 1 ||
      month > 12 ||
      day < 1 ||
      day > 31
    ) {
      throw new BadRequestException('بيانات اليوم أو الشهر أو السنة غير صالحة');
    }

    const probe = new Date(Date.UTC(year, month - 1, day));
    if (
      probe.getUTCFullYear() !== year ||
      probe.getUTCMonth() !== month - 1 ||
      probe.getUTCDate() !== day
    ) {
      throw new BadRequestException('التاريخ المطلوب غير موجود في التقويم');
    }

    // tzOffsetMinutes represents minutes east of UTC (e.g. +60 for UTC+1, +120 for UTC+2).
    // Defaults to 0 (UTC server time) so day bounds [00:00:00.000 - 23:59:59.999] are deterministic.
    const rawTzOffset =
      query.tzOffset !== undefined ? Number(query.tzOffset) : 0;
    const tzOffsetMinutes = Number.isFinite(rawTzOffset) ? rawTzOffset : 0;
    const offsetMs = tzOffsetMinutes * 60 * 1000;

    const startOfDay = new Date(
      Date.UTC(year, month - 1, day, 0, 0, 0, 0) - offsetMs,
    );
    const endOfDay = new Date(
      Date.UTC(year, month - 1, day, 23, 59, 59, 999) - offsetMs,
    );

    const paddedMonth = String(month).padStart(2, '0');
    const paddedDay = String(day).padStart(2, '0');

    return {
      date: `${year}-${paddedMonth}-${paddedDay}`,
      startOfDay,
      endOfDay,
      tzOffsetMinutes,
    };
  }

  async createPatient(
    createPatientDto: CreatePatientDto,
    user?: UserDocument,
  ): Promise<Patient> {
    const clinicIdStr = user?.clinicId?.toString() || createPatientDto.clinicId;
    const phoneCode = await this.resolvePhoneCode(user, clinicIdStr);
    const normalizedPhone = normalizePhoneNumber(
      createPatientDto.phone,
      phoneCode,
    );

    const duplicateFilter: Record<string, unknown> = { phone: normalizedPhone };
    if (clinicIdStr && Types.ObjectId.isValid(clinicIdStr)) {
      duplicateFilter.clinicId = new Types.ObjectId(clinicIdStr);
    }

    const existingPatient = await this.patientModel.findOne(duplicateFilter);
    if (existingPatient) {
      throw new ConflictException('رقم الهاتف مسجل مسبقاً لمريض آخر');
    }

    const newPatient = new this.patientModel({
      ...createPatientDto,
      phone: normalizedPhone,
      ...(clinicIdStr && Types.ObjectId.isValid(clinicIdStr)
        ? { clinicId: new Types.ObjectId(clinicIdStr) }
        : {}),
    });
    return newPatient.save();
  }

  async findAll(query: SearchQueryParams = {}, user?: UserDocument) {
    const baseFilter: Record<string, unknown> = {};
    if (user?.clinicId) {
      baseFilter.clinicId = user.clinicId;
    }

    const dateRange = this.resolveVisitDateRange(query);
    if (dateRange) {
      const visitedPatientIds = await this.visitModel.distinct('patientId', {
        visitDate: {
          $gte: dateRange.startOfDay,
          $lte: dateRange.endOfDay,
        },
      });
      baseFilter._id = { $in: visitedPatientIds };
    }

    const baseQuery = this.patientModel.find(baseFilter);
    const features = new ApiFeatures<PatientDocument>(baseQuery, query)
      .filter()
      .search(['name', 'phone', 'address']);

    const total = await features.mongooseQuery
      .clone()
      .skip(0)
      .limit(0)
      .countDocuments();

    features.sort('-createdAt').fields().pagination();
    const patients = await features.mongooseQuery.exec();

    return {
      page: features.pageNumber,
      limit: features.limitNumber,
      total,
      totalPages: Math.ceil(total / features.limitNumber) || 1,
      count: patients.length,
      ...(dateRange ? { dateRange } : {}),
      patients,
    };
  }

  async findById(id: string, user?: UserDocument): Promise<Patient> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('معرف المريض غير صالح');
    }
    const patient = await this.patientModel.findById(id).exec();
    if (!patient) {
      throw new NotFoundException('المريض غير موجود');
    }
    this.assertClinicAccess(patient, user);
    return patient;
  }

  async updatePatient(
    id: string,
    updatePatientDto: UpdatePatientDto,
    user?: UserDocument,
  ): Promise<Patient> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('معرف المريض غير صالح');
    }

    const existingRecord = await this.patientModel.findById(id).exec();
    if (!existingRecord) {
      throw new NotFoundException('المريض المراد تحديثه غير موجود');
    }
    this.assertClinicAccess(existingRecord, user);

    const effectiveClinicId =
      existingRecord.clinicId?.toString() || user?.clinicId?.toString();
    const payload: UpdatePatientDto = { ...updatePatientDto };

    if (payload.phone) {
      const phoneCode = await this.resolvePhoneCode(user, effectiveClinicId);
      payload.phone = normalizePhoneNumber(payload.phone, phoneCode);

      const duplicateFilter: Record<string, unknown> = {
        phone: payload.phone,
        _id: { $ne: id },
      };
      if (effectiveClinicId && Types.ObjectId.isValid(effectiveClinicId)) {
        duplicateFilter.clinicId = new Types.ObjectId(effectiveClinicId);
      }

      const existingPatient = await this.patientModel.findOne(duplicateFilter);
      if (existingPatient) {
        throw new ConflictException(
          'رقم الهاتف الجديد مستخدم بالفعل لمريض آخر',
        );
      }
    }

    const trackedFields = [
      'name',
      'phone',
      'age',
      'gender',
      'address',
      'medicalHistory',
      'allergies',
      'photo',
      'documents',
    ] as const;

    const changes: Record<string, { oldValue: unknown; newValue: unknown }> =
      {};
    for (const field of trackedFields) {
      const newVal = payload[field];
      const oldVal = existingRecord[field];
      if (newVal !== undefined && newVal !== oldVal) {
        changes[field] = { oldValue: oldVal, newValue: newVal };
      }
    }

    const updateOperation: Record<string, unknown> = { $set: payload };
    if (Object.keys(changes).length > 0) {
      const historyEntry: PatientUpdateHistoryEntry = {
        updatedAt: new Date(),
        ...(user?._id ? { updatedBy: user._id } : {}),
        changes,
      };
      updateOperation.$push = { updateHistory: historyEntry };
    }

    const updatedPatient = await this.patientModel
      .findByIdAndUpdate(id, updateOperation, { new: true })
      .exec();

    if (!updatedPatient) {
      throw new NotFoundException('المريض المراد تحديثه غير موجود');
    }

    return updatedPatient;
  }

  async updatePatientPhoto(
    id: string,
    photoUrl: string,
    user?: UserDocument,
  ): Promise<Patient> {
    return this.updatePatient(id, { photo: photoUrl }, user);
  }

  async updatePatientDocument(
    id: string,
    documentUrl: string,
    user?: UserDocument,
  ): Promise<Patient> {
    return this.updatePatient(id, { documents: documentUrl }, user);
  }

  async removePatient(
    id: string,
    user?: UserDocument,
  ): Promise<{ message: string }> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('معرف المريض غير صالح');
    }
    const existingRecord = await this.patientModel.findById(id).exec();
    if (!existingRecord) {
      throw new NotFoundException('المريض المراد حذفه غير موجود');
    }
    this.assertClinicAccess(existingRecord, user);

    await this.patientModel.findByIdAndDelete(id).exec();
    return { message: 'تم حذف المريض بنجاح' };
  }
}
