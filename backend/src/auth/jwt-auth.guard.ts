import {ExecutionContext, ForbiddenException, Injectable} from '@nestjs/common';
import {AuthGuard} from '@nestjs/passport';
import type {Request} from 'express';
import {getClientIp} from './client-ip';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  async canActivate(context: ExecutionContext) {
    const active = await super.canActivate(context);
    if (!active) return false;

    const request = context
      .switchToHttp()
      .getRequest<Request & {user?: {sub?: string; loginIp?: string}}>();
    const userId = request.user?.sub;
    const tokenIp = request.user?.loginIp || '';
    const requestIp = getClientIp(request);
    if (!userId || !tokenIp || tokenIp !== requestIp) {
      throw new ForbiddenException('Tài khoản chỉ được dùng trên IP đã đăng nhập.');
    }
    return true;
  }
}
