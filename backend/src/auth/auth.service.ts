import {Injectable, UnauthorizedException} from '@nestjs/common';
import {ConfigService} from '@nestjs/config';
import {JwtService} from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import {UsersService} from '../users/users.service';
import {LoginDto} from './dto/login.dto';
import {RegisterDto} from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    const passwordHash = await bcrypt.hash(dto.password, 12);
    const trialExpiresAt = new Date();
    trialExpiresAt.setDate(trialExpiresAt.getDate() + 7);
    const user = await this.usersService.create({
      phone: dto.phone,
      fullName: dto.fullName,
      passwordHash,
      subscriptionExpiresAt: trialExpiresAt,
    });
    return this.buildAuthResponse(user);
  }

  async login(dto: LoginDto) {
    const user = await this.usersService.findByPhone(dto.phone);
    if (!user) throw new UnauthorizedException('Sai số điện thoại hoặc mật khẩu.');
    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Sai số điện thoại hoặc mật khẩu.');
    return this.buildAuthResponse(user);
  }

  async renew(userId: string) {
    const user = await this.usersService.renewSubscription(userId, 30);
    if (!user) throw new UnauthorizedException('Không tìm thấy tài khoản.');
    return this.buildAuthResponse(user);
  }

  private buildAuthResponse(user: {
    id?: string;
    _id?: unknown;
    phone: string;
    fullName: string;
    subscriptionStatus: string;
    subscriptionExpiresAt: Date;
  }) {
    const userId = user.id || String(user._id);
    const token = this.jwtService.sign({sub: userId, phone: user.phone});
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
      },
    };
  }
}
