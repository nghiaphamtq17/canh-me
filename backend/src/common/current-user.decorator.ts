import {createParamDecorator, ExecutionContext} from '@nestjs/common';

export type AuthUser = {
  sub: string;
  phone: string;
};

export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext): AuthUser => {
    const request = context.switchToHttp().getRequest<{user: AuthUser}>();
    return request.user;
  },
);
