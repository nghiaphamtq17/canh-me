import {Body, Controller, Post} from '@nestjs/common';
import {CreateMiniAppPaymentReceiptDto} from './dto/create-mini-app-payment-receipt.dto';
import {PaymentReceiptsService} from './payment-receipts.service';

@Controller('mini-app/payment-receipts')
export class MiniAppPaymentReceiptsController {
  constructor(private readonly paymentReceipts: PaymentReceiptsService) {}

  @Post()
  create(@Body() body: CreateMiniAppPaymentReceiptDto) {
    return this.paymentReceipts.createForPhone(body.phone, body);
  }
}
