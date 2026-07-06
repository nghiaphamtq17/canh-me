import {Injectable, UnauthorizedException} from '@nestjs/common';
import {ConfigService} from '@nestjs/config';
import {PassportStrategy} from '@nestjs/passport';
import {ExtractJwt, Strategy} from 'passport-jwt';
import {UsersService} from '../users/users.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly usersService: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('JWT_SECRET', 'change-me'),
    });
  }

  async validate(payload: {sub: string; phone: string; loginIp?: string}) {
    const user = await this.usersService.findById(payload.sub);
    if (!user || !payload.loginIp || user.activeLoginIp !== payload.loginIp) {
      throw new UnauthorizedException('Phiên đăng nhập đã bị thay thế bởi IP khác.');
    }
    return payload;
  }
}
