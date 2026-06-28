import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import {Request} from 'express';
import {readFileSync} from 'fs';
import {join} from 'path';
import {AdminService} from './admin.service';

@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get()
  @Header('Content-Type', 'text/html; charset=utf-8')
  dashboard() {
    return ADMIN_HTML;
  }

  @Post('api/login')
  login(@Body() body: {username?: string; password?: string}) {
    return this.adminService.login(body);
  }

  @Get('api/overview')
  overview(@Req() request: Request) {
    this.adminService.assertAdmin(request.headers.authorization);
    return this.adminService.overview();
  }

  @Get('api/users')
  users(@Req() request: Request) {
    this.adminService.assertAdmin(request.headers.authorization);
    return this.adminService.listUsers();
  }

  @Get('api/users/:userId')
  userDetail(@Req() request: Request, @Param('userId') userId: string) {
    this.adminService.assertAdmin(request.headers.authorization);
    return this.adminService.getUserDetail(userId);
  }

  @Patch('api/users/:userId')
  updateUser(
    @Req() request: Request,
    @Param('userId') userId: string,
    @Body()
    body: {
      fullName?: string;
      subscriptionStatus?: 'trial' | 'active' | 'expired';
      subscriptionExpiresAt?: string;
    },
  ) {
    this.adminService.assertAdmin(request.headers.authorization);
    return this.adminService.updateUser(userId, body);
  }

  @Patch('api/users/:userId/settings')
  updateSettings(
    @Req() request: Request,
    @Param('userId') userId: string,
    @Body() body: Record<string, unknown>,
  ) {
    this.adminService.assertAdmin(request.headers.authorization);
    return this.adminService.updateSettings(userId, body);
  }

  @Patch('api/users/:userId/groups/:zaloGroupId')
  updateGroup(
    @Req() request: Request,
    @Param('userId') userId: string,
    @Param('zaloGroupId') zaloGroupId: string,
    @Body() body: {isWatching?: boolean},
  ) {
    this.adminService.assertAdmin(request.headers.authorization);
    return this.adminService.updateGroup(userId, zaloGroupId, body);
  }
}

const ADMIN_HTML = readFileSync(
  join(process.cwd(), 'src/admin/admin-dashboard.html'),
  'utf8',
);
