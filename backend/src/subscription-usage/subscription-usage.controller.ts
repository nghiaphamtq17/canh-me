import {Body, Controller, Get, Post, UseGuards} from '@nestjs/common';
import {JwtAuthGuard} from '../auth/jwt-auth.guard';
import {CurrentUser} from '../common/current-user.decorator';
import {SubscriptionUsageService} from './subscription-usage.service';

@UseGuards(JwtAuthGuard)
@Controller('subscription-usage')
export class SubscriptionUsageController {
  constructor(private readonly usageService: SubscriptionUsageService) {}

  @Get('summary')
  summary(@CurrentUser() user: {sub: string}) {
    return this.usageService.getSummary(user.sub);
  }

  @Post('consume')
  consume(
    @CurrentUser() user: {sub: string},
    @Body() body: {messageId?: string},
  ) {
    return this.usageService.consume(user.sub, String(body.messageId || ''));
  }
}
