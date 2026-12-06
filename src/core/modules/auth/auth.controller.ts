import {
  Controller,
  Post,
  Body,
  Get,
  Patch,
  Param,
  UseGuards,
  Request,
  UseInterceptors,
  UploadedFiles,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { AuthService } from './auth.service';
import { SignupDto } from './dto/signup.dto';
import { SigninDto } from './dto/signin.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { UpdateUserRoleDto } from './dto/update-role.dto';
import { JwtAuthGuard } from '../../guards/jwt-auth.guard';
import { RolesGuard } from '../../guards/roles.guard';
import { Roles } from '../../decorators/roles.decorator';
import { multerConfig } from '../../middleware/upload.config';
import type { UserDocument } from '../../models/user.model';
import { UserRole } from '../../enums';
import { CloudinaryService } from '../cloudinary/cloudinary.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  @Get('countries')
  getSupportedCountries() {
    return this.authService.getSupportedCountries();
  }

  @Post('signup')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'photo', maxCount: 1 },
        { name: 'avatar', maxCount: 1 },
      ],
      multerConfig,
    ),
  )
  async signup(
    @Body() dto: SignupDto,
    @UploadedFiles()
    files?: {
      photo?: Express.Multer.File[];
      avatar?: Express.Multer.File[];
    },
  ) {
    const uploadedFile = files?.photo?.[0] || files?.avatar?.[0];
    if (uploadedFile) {
      const result = await this.cloudinaryService.uploadImage(uploadedFile);
      dto.photo = result.secure_url;
    }
    return this.authService.signup(dto);
  }

  @Post('verify-otp')
  async verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyOtp(dto);
  }

  @Post('signin')
  async signin(@Body() dto: SigninDto) {
    return this.authService.signin(dto);
  }

  @Post('forgot-password')
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto.email);
  }

  @Post('reset-password')
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  getProfile(@Request() req: { user: UserDocument }): UserDocument {
    return req.user;
  }

  @UseGuards(JwtAuthGuard)
  @Patch('role')
  async switchOwnRole(
    @Request() req: { user: UserDocument },
    @Body() dto: UpdateUserRoleDto,
  ) {
    return this.authService.switchOwnRole(req.user._id.toString(), dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.DOCTOR)
  @Patch('users/:id/role')
  async updateUserRole(
    @Request() req: { user: UserDocument },
    @Param('id') id: string,
    @Body() dto: UpdateUserRoleDto,
  ) {
    return this.authService.updateUserRole(req.user, id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.DOCTOR)
  @Get('users')
  async getClinicUsers(@Request() req: { user: UserDocument }) {
    return this.authService.getClinicUsers(req.user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.DOCTOR, UserRole.RECEPTIONIST, UserRole.ASSISTANT)
  @Get('doctors-list')
  async getDoctorsList(@Request() req: { user: UserDocument }) {
    return this.authService.getAllDoctors(req.user);
  }
}
