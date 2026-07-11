import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Req,
  Delete,
} from '@nestjs/common';
import {Request} from 'express';
import {existsSync, readFileSync} from 'fs';
import {join} from 'path';
import {PlanInput} from '../subscription-plans/subscription-plans.service';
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

  @Get('api/default-settings')
  defaultSettings(@Req() request: Request) {
    this.adminService.assertAdmin(request.headers.authorization);
    return this.adminService.getDefaultSettings();
  }

  @Patch('api/default-settings')
  updateDefaultSettings(
    @Req() request: Request,
    @Body() body: Record<string, unknown>,
  ) {
    this.adminService.assertAdmin(request.headers.authorization);
    return this.adminService.updateDefaultSettings(body);
  }

  @Get('api/payment-config')
  paymentConfig(@Req() request: Request) {
    this.adminService.assertAdmin(request.headers.authorization);
    return this.adminService.getPaymentConfig();
  }

  @Patch('api/payment-config')
  updatePaymentConfig(
    @Req() request: Request,
    @Body()
    body: {
      qrImageUrl?: string;
      contactZaloUrl?: string;
    },
  ) {
    this.adminService.assertAdmin(request.headers.authorization);
    return this.adminService.updatePaymentConfig(body);
  }

  @Get('api/payment-receipts')
  paymentReceipts(@Req() request: Request) {
    this.adminService.assertAdmin(request.headers.authorization);
    return this.adminService.listPaymentReceipts();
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
      subscriptionPlanId?: string;
    },
  ) {
    this.adminService.assertAdmin(request.headers.authorization);
    return this.adminService.updateUser(userId, body);
  }

  @Get('api/plans')
  plans(@Req() request: Request) {
    this.adminService.assertAdmin(request.headers.authorization);
    return this.adminService.listPlans();
  }

  @Post('api/plans')
  createPlan(@Req() request: Request, @Body() body: PlanInput) {
    this.adminService.assertAdmin(request.headers.authorization);
    return this.adminService.createPlan(body);
  }

  @Patch('api/plans/:planId')
  updatePlan(
    @Req() request: Request,
    @Param('planId') planId: string,
    @Body() body: PlanInput,
  ) {
    this.adminService.assertAdmin(request.headers.authorization);
    return this.adminService.updatePlan(planId, body);
  }

  @Delete('api/plans/:planId')
  removePlan(@Req() request: Request, @Param('planId') planId: string) {
    this.adminService.assertAdmin(request.headers.authorization);
    return this.adminService.removePlan(planId);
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

function readAdminHtml() {
  const candidates = [
    join(process.cwd(), 'src/admin/admin-dashboard.html'),
    join(process.cwd(), 'backend/src/admin/admin-dashboard.html'),
    join(__dirname, 'admin-dashboard.html'),
  ];
  const filePath = candidates.find(candidate => existsSync(candidate));
  if (!filePath) {
    return '<!doctype html><html><body><h1>Zalo Nhanh Admin</h1><p>Dashboard file not found.</p></body></html>';
  }
  return readFileSync(filePath, 'utf8');
}

const ADMIN_HTML = readAdminHtml();
