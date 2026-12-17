import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { MedicationService } from './medication.service';
import {
  CreateMedicationDto,
  MedicationQueryDto,
  UpdateMedicationDto,
  UpdateMedicationLocalNameDto,
} from './dto/medication.dto';
import { JwtAuthGuard } from '../../guards/jwt-auth.guard';
import { RolesGuard } from '../../guards/roles.guard';
import { Roles } from '../../decorators/roles.decorator';
import { UserRole } from '../../enums';
import type { UserDocument } from '../../models/user.model';
import type { SearchQueryParams } from '../../utils/api-features';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('medications')
export class MedicationController {
  constructor(private readonly medicationService: MedicationService) {}

  @Post()
  @Roles(UserRole.DOCTOR, UserRole.ASSISTANT)
  async create(
    @Body() createDto: CreateMedicationDto,
    @Request() req: { user?: UserDocument },
  ) {
    const medication = await this.medicationService.create(createDto, req.user);
    return {
      message: 'تم إضافة الدواء بنجاح',
      medication,
    };
  }

  @Get()
  @Roles(UserRole.DOCTOR, UserRole.RECEPTIONIST, UserRole.ASSISTANT)
  async findAll(
    @Query() query: MedicationQueryDto,
    @Request() req: { user?: UserDocument },
  ) {
    return this.medicationService.findAll(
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
    return this.medicationService.findById(id, req.user);
  }

  @Put(':id')
  @Roles(UserRole.DOCTOR, UserRole.ASSISTANT)
  async update(
    @Param('id') id: string,
    @Body() updateDto: UpdateMedicationDto,
    @Request() req: { user?: UserDocument },
  ) {
    const medication = await this.medicationService.update(
      id,
      updateDto,
      req.user,
    );
    return {
      message: 'تم تحديث بيانات الدواء بنجاح',
      medication,
    };
  }

  @Patch(':id')
  @Roles(UserRole.DOCTOR, UserRole.ASSISTANT)
  async patchUpdate(
    @Param('id') id: string,
    @Body() updateDto: UpdateMedicationDto,
    @Request() req: { user?: UserDocument },
  ) {
    const medication = await this.medicationService.update(
      id,
      updateDto,
      req.user,
    );
    return {
      message: 'تم تحديث بيانات الدواء بنجاح',
      medication,
    };
  }

  @Patch(':id/local-name')
  @Roles(UserRole.DOCTOR, UserRole.ASSISTANT)
  async updateLocalName(
    @Param('id') id: string,
    @Body() dto: UpdateMedicationLocalNameDto,
    @Request() req: { user?: UserDocument },
  ) {
    const medication = await this.medicationService.updateLocalName(
      id,
      dto,
      req.user,
    );
    return {
      message: 'تم تحديث الاسم المحلي للدواء بنجاح',
      medication,
    };
  }

  @Delete(':id')
  @Roles(UserRole.DOCTOR)
  async remove(
    @Param('id') id: string,
    @Request() req: { user?: UserDocument },
  ) {
    return this.medicationService.remove(id, req.user);
  }
}
