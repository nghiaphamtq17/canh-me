import {Injectable, UnauthorizedException} from '@nestjs/common';
import {ConfigService} from '@nestjs/config';
import {JwtService} from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import {SettingsService} from '../settings/settings.service';
import {SubscriptionLogsService} from '../subscription-logs/subscription-logs.service';
import {UsersService} from '../users/users.service';
import {LoginDto} from './dto/login.dto';
import {RegisterDto} from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly settingsService: SettingsService,
    private readonly subscriptionLogs: SubscriptionLogsService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto, loginIp = 'unknown') {
    const passwordHash = await bcrypt.hash(dto.password, 12);
    const trialExpiresAt = new Date();
    trialExpiresAt.setDate(trialExpiresAt.getDate() + 7);
    const user = await this.usersService.create({
      phone: dto.phone,
      fullName: dto.fullName,
      passwordHash,
      subscriptionExpiresAt: trialExpiresAt,
    });
    await Promise.all([
      this.settingsService.createForNewUser(user._id),
      this.subscriptionLogs.create({
        userId: user._id,
        action: 'registered_trial',
        actor: 'system',
        actorName: 'system',
        note: 'Tạo tài khoản mới với gói dùng thử 7 ngày.',
        after: {
          subscriptionStatus: user.subscriptionStatus,
          subscriptionExpiresAt: user.subscriptionExpiresAt,
        },
      }),
    ]);
    const loggedUser = await this.usersService.updateLoginIp(user._id, loginIp);
    return this.buildAuthResponse(loggedUser || user, loginIp);
  }

  async login(dto: LoginDto, loginIp = 'unknown') {
    const user = await this.usersService.findByPhone(dto.phone);
    if (!user) throw new UnauthorizedException('Sai số điện thoại hoặc mật khẩu.');
    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Sai số điện thoại hoặc mật khẩu.');
    const loggedUser = await this.usersService.updateLoginIp(user._id, loginIp);
    return this.buildAuthResponse(loggedUser || user, loginIp);
  }

  async renew(userId: string) {
    const before = await this.usersService.findById(userId);
    const user = await this.usersService.renewSubscription(userId, 30);
    if (!user) throw new UnauthorizedException('Không tìm thấy tài khoản.');
    await this.subscriptionLogs.create({
      userId: user._id,
      action: 'renewed',
      actor: 'user',
      actorName: user.phone,
      note: 'Người dùng gia hạn thêm 30 ngày.',
      before: before
        ? {
            subscriptionStatus: before.subscriptionStatus,
            subscriptionExpiresAt: before.subscriptionExpiresAt,
          }
        : null,
      after: {
        subscriptionStatus: user.subscriptionStatus,
        subscriptionExpiresAt: user.subscriptionExpiresAt,
      },
    });
    return this.buildAuthResponse(user, user.activeLoginIp || 'unknown');
  }

  private buildAuthResponse(user: {
    id?: string;
    _id?: unknown;
    phone: string;
    fullName: string;
    subscriptionStatus: string;
    subscriptionExpiresAt: Date;
    subscriptionPlanId?: string;
    subscriptionPlanName?: string;
    subscriptionPlanNotificationsEnabled?: boolean;
    subscriptionPlanMode?: string;
    subscriptionUsageLimit?: number;
    subscriptionResetPeriod?: string;
    activeLoginIp?: string;
  }, loginIp = user.activeLoginIp || 'unknown') {
    const userId = user.id || String(user._id);
    const isTrial = user.subscriptionStatus === 'trial';
    const token = this.jwtService.sign({sub: userId, phone: user.phone, loginIp});
    return {
      accessToken: token,
      tokenType: 'Bearer',
      expiresIn: this.config.get<string>('JWT_EXPIRES_IN', '30d'),
      user: {
        id: userId,
        phone: user.phone,
        fullName: user.fullName,
        subscriptionStatus: user.subscriptionStatus,
        subscriptionExpiresAt: user.subscriptionExpiresAt,
        subscriptionPlanId: user.subscriptionPlanId || '',
        subscriptionPlanName: user.subscriptionPlanName || '',
        subscriptionPlanNotificationsEnabled:
          isTrial ? false : user.subscriptionPlanNotificationsEnabled ?? true,
        subscriptionPlanMode: isTrial
          ? 'none'
          : user.subscriptionPlanMode || 'full',
        subscriptionUsageLimit: isTrial ? 0 : user.subscriptionUsageLimit || 0,
        subscriptionResetPeriod: isTrial
          ? 'none'
          : user.subscriptionResetPeriod || 'none',
      },
    };
  }
}
