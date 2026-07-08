import {Body, Controller, Post, UseGuards} from '@nestjs/common';
import {JwtAuthGuard} from '../auth/jwt-auth.guard';
import {CurrentUser} from '../common/current-user.decorator';
import {VerifyIapPurchaseDto} from './dto/verify-iap-purchase.dto';
import {IapPurchasesService} from './iap-purchases.service';

@UseGuards(JwtAuthGuard)
@Controller('iap-purchases')
export class IapPurchasesController {
  constructor(private readonly iapPurchases: IapPurchasesService) {}

  @Post('verify')
  verify(
    @CurrentUser() user: {sub: string},
    @Body() body: VerifyIapPurchaseDto,
  ) {
    return this.iapPurchases.verifyAndApply(user.sub, body);
  }
}
