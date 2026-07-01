import {Body, Controller, Get, Post, UseGuards} from '@nestjs/common';
import {CurrentUser} from '../common/current-user.decorator';
import {UsersService} from '../users/users.service';
import {AuthService} from './auth.service';
import {LoginDto} from './dto/login.dto';
import {RegisterDto} from './dto/register.dto';
import {JwtAuthGuard} from './jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
  ) {}

  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  async me(@CurrentUser() user: {sub: string}) {
    const found = await this.usersService.findById(user.sub);
    const isTrial = found?.subscriptionStatus === 'trial';
    return found
      ? {
          id: found.id,
          phone: found.phone,
          fullName: found.fullName,
          subscriptionStatus: found.subscriptionStatus,
          subscriptionExpiresAt: found.subscriptionExpiresAt,
          subscriptionPlanId: found.subscriptionPlanId || '',
          subscriptionPlanName: found.subscriptionPlanName || '',
          subscriptionPlanNotificationsEnabled:
            isTrial ? false : found.subscriptionPlanNotificationsEnabled ?? true,
          subscriptionPlanMode: isTrial
            ? 'none'
            : found.subscriptionPlanMode || 'full',
          subscriptionUsageLimit: isTrial ? 0 : found.subscriptionUsageLimit || 0,
          subscriptionResetPeriod: isTrial
            ? 'none'
            : found.subscriptionResetPeriod || 'none',
        }
      : null;
  }

  @UseGuards(JwtAuthGuard)
  @Post('renew')
  renew(@CurrentUser() user: {sub: string}) {
    return this.authService.renew(user.sub);
  }
}
