import {
  Controller,
  Get,
  Body,
  Put,
  Patch,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ClinicSettingsService } from './settings.service';
import { UpdateClinicSettingsDto } from './dto/settings.dto';
import { JwtAuthGuard } from '../../guards/jwt-auth.guard';
import { RolesGuard } from '../../guards/roles.guard';
import { Roles } from '../../decorators/roles.decorator';
import { UserRole } from '../../enums';
import type { UserDocument } from '../../models/user.model';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('settings')
export class ClinicSettingsController {
  constructor(private readonly clinicSettingsService: ClinicSettingsService) {}

  @Get('countries')
  @Roles(UserRole.DOCTOR, UserRole.RECEPTIONIST, UserRole.ASSISTANT)
  getSupportedCountries() {
    return this.clinicSettingsService.getSupportedCountries();
  }

  @Get()
  @Roles(UserRole.DOCTOR, UserRole.RECEPTIONIST, UserRole.ASSISTANT)
  async getSettings(@Request() req: { user?: UserDocument }) {
    return this.clinicSettingsService.getSettings(
      req.user?.clinicId?.toString(),
    );
  }

  @Put()
  @Roles(UserRole.DOCTOR)
  async updateSettings(
    @Body() updateDto: UpdateClinicSettingsDto,
    @Request() req: { user?: UserDocument },
  ) {
    return this.clinicSettingsService.updateSettings(
      updateDto,
      req.user?.clinicId?.toString(),
    );
  }

  @Patch()
  @Roles(UserRole.DOCTOR)
  async patchSettings(
    @Body() updateDto: UpdateClinicSettingsDto,
    @Request() req: { user?: UserDocument },
  ) {
    return this.clinicSettingsService.updateSettings(
      updateDto,
      req.user?.clinicId?.toString(),
    );
  }
}
