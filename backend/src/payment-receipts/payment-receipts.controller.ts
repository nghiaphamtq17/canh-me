import {Body, Controller, Post, UseGuards} from '@nestjs/common';
import {CurrentUser} from '../common/current-user.decorator';
import {JwtAuthGuard} from '../auth/jwt-auth.guard';
import {
  CreatePaymentReceiptInput,
  PaymentReceiptsService,
} from './payment-receipts.service';

@Controller('payment-receipts')
export class PaymentReceiptsController {
  constructor(private readonly paymentReceipts: PaymentReceiptsService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  create(
    @CurrentUser() user: {sub: string},
    @Body() body: CreatePaymentReceiptInput,
  ) {
    return this.paymentReceipts.create(user.sub, body);
  }
}
