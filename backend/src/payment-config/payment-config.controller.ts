import {Controller, Get} from '@nestjs/common';
import {PaymentConfigService} from './payment-config.service';

@Controller('payment-config')
export class PaymentConfigController {
  constructor(private readonly paymentConfig: PaymentConfigService) {}

  @Get()
  get() {
    return this.paymentConfig.get();
  }
}
