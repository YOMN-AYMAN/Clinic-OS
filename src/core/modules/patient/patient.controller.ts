import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Put,
  Patch,
  Delete,
  Query,
  Request,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  UploadedFiles,
  BadRequestException,
} from '@nestjs/common';
import {
  FileInterceptor,
  FileFieldsInterceptor,
} from '@nestjs/platform-express';
import { PatientService } from './patient.service';
import {
  CreatePatientDto,
  PatientQueryDto,
  UpdatePatientDto,
} from './dto/patient.dto';
import { JwtAuthGuard } from '../../guards/jwt-auth.guard';
import { RolesGuard } from '../../guards/roles.guard';
import { Roles } from '../../decorators/roles.decorator';
import { multerConfig } from '../../middleware/upload.config';
import type { Express } from 'express';
import { UserRole } from '../../enums';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import type { UserDocument } from '../../models/user.model';
import type { SearchQueryParams } from '../../utils/api-features';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('patients')
export class PatientController {
  constructor(
    private readonly patientService: PatientService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  @Post()
  @Roles(UserRole.DOCTOR, UserRole.RECEPTIONIST, UserRole.ASSISTANT)
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'photo', maxCount: 1 },
        { name: 'documents', maxCount: 1 },
      ],
      multerConfig,
    ),
  )
  async create(
    @Body() createPatientDto: CreatePatientDto,
    @Request() req: { user?: UserDocument },
    @UploadedFiles()
    files?: {
      photo?: Express.Multer.File[];
      documents?: Express.Multer.File[];
    },
  ) {
    if (files?.photo?.[0]) {
      const uploadRes = await this.cloudinaryService.uploadImage(
        files.photo[0],
      );
      createPatientDto.photo = uploadRes.secure_url;
    }

    if (files?.documents?.[0]) {
      const uploadRes = await this.cloudinaryService.uploadImage(
        files.documents[0],
      );
      createPatientDto.documents = uploadRes.secure_url;
    }

    const patient = await this.patientService.createPatient(
      createPatientDto,
      req.user,
    );
    return {
      message: 'تم تسجيل المريض ورفع المستندات بنجاح',
      patient,
    };
  }

  @Get()
  @Roles(UserRole.DOCTOR, UserRole.RECEPTIONIST, UserRole.ASSISTANT)
  async findAll(
    @Query() query: PatientQueryDto,
    @Request() req: { user?: UserDocument },
  ) {
    return this.patientService.findAll(
      query as unknown as SearchQueryParams,
      req.user,
    );
  }

  @Get('by-date')
  @Roles(UserRole.DOCTOR, UserRole.RECEPTIONIST, UserRole.ASSISTANT)
  async findByVisitDate(
    @Query() query: PatientQueryDto,
    @Request() req: { user?: UserDocument },
  ) {
    return this.patientService.findAll(
      query as unknown as SearchQueryParams,
      req.user,
    );
  }

  @Get(':id')
  @Roles(UserRole.DOCTOR, UserRole.RECEPTIONIST, UserRole.ASSISTANT)
  async findOne(
    @Param('id') id: string,
    @Request() req: { user?: UserDocument },
  ) {
    return this.patientService.findById(id, req.user);
  }

  @Put(':id')
  @Roles(UserRole.DOCTOR, UserRole.RECEPTIONIST, UserRole.ASSISTANT)
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'photo', maxCount: 1 },
        { name: 'avatar', maxCount: 1 },
        { name: 'documents', maxCount: 1 },
      ],
      multerConfig,
    ),
  )
  async update(
    @Param('id') id: string,
    @Body() updatePatientDto: UpdatePatientDto,
    @Request() req: { user?: UserDocument },
    @UploadedFiles()
    files?: {
      photo?: Express.Multer.File[];
      avatar?: Express.Multer.File[];
      documents?: Express.Multer.File[];
    },
  ) {
    return this.handlePatientUpdate(id, updatePatientDto, req.user, files);
  }

  @Patch(':id')
  @Roles(UserRole.DOCTOR, UserRole.RECEPTIONIST, UserRole.ASSISTANT)
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'photo', maxCount: 1 },
        { name: 'avatar', maxCount: 1 },
        { name: 'documents', maxCount: 1 },
      ],
      multerConfig,
    ),
  )
  async patchUpdate(
    @Param('id') id: string,
    @Body() updatePatientDto: UpdatePatientDto,
    @Request() req: { user?: UserDocument },
    @UploadedFiles()
    files?: {
      photo?: Express.Multer.File[];
      avatar?: Express.Multer.File[];
      documents?: Express.Multer.File[];
    },
  ) {
    return this.handlePatientUpdate(id, updatePatientDto, req.user, files);
  }

  private async handlePatientUpdate(
    id: string,
    updatePatientDto: UpdatePatientDto,
    user?: UserDocument,
    files?: {
      photo?: Express.Multer.File[];
      avatar?: Express.Multer.File[];
      documents?: Express.Multer.File[];
    },
  ) {
    const photoFile = files?.photo?.[0] || files?.avatar?.[0];
    if (photoFile) {
      const uploadRes = await this.cloudinaryService.uploadImage(photoFile);
      updatePatientDto.photo = uploadRes.secure_url;
    }

    const docFile = files?.documents?.[0];
    if (docFile) {
      const uploadRes = await this.cloudinaryService.uploadImage(docFile);
      updatePatientDto.documents = uploadRes.secure_url;
    }

    const patient = await this.patientService.updatePatient(
      id,
      updatePatientDto,
      user,
    );
    return {
      message: 'تم تحديث بيانات المريض بنجاح',
      patient,
    };
  }

  @Post(':id/photo')
  @Roles(UserRole.DOCTOR, UserRole.RECEPTIONIST, UserRole.ASSISTANT)
  @UseInterceptors(FileInterceptor('photo', multerConfig))
  async uploadPhoto(
    @Param('id') id: string,
    @Request() req: { user?: UserDocument },
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('يرجى اختيار صورة لرفعها');
    }
    const uploadRes = await this.cloudinaryService.uploadImage(file);
    const patient = await this.patientService.updatePatientPhoto(
      id,
      uploadRes.secure_url,
      req.user,
    );
    return {
      message: 'تم رفع صورة المريض بنجاح',
      patient,
    };
  }

  @Post(':id/documents')
  @Roles(UserRole.DOCTOR, UserRole.RECEPTIONIST, UserRole.ASSISTANT)
  @UseInterceptors(FileInterceptor('documents', multerConfig))
  async uploadDocument(
    @Param('id') id: string,
    @Request() req: { user?: UserDocument },
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('يرجى اختيار مستند لرفعه');
    }
    const uploadRes = await this.cloudinaryService.uploadImage(file);
    const patient = await this.patientService.updatePatientDocument(
      id,
      uploadRes.secure_url,
      req.user,
    );
    return {
      message: 'تم رفع مستند المريض بنجاح',
      patient,
    };
  }

  @Delete(':id')
  @Roles(UserRole.DOCTOR)
  async remove(
    @Param('id') id: string,
    @Request() req: { user?: UserDocument },
  ) {
    return this.patientService.removePatient(id, req.user);
  }
}
