import {Module} from '@nestjs/common';
import {MongooseModule} from '@nestjs/mongoose';
import {PaymentConfigController} from './payment-config.controller';
import {PaymentConfig, PaymentConfigSchema} from './payment-config.schema';
import {PaymentConfigService} from './payment-config.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      {name: PaymentConfig.name, schema: PaymentConfigSchema},
    ]),
  ],
  controllers: [PaymentConfigController],
  providers: [PaymentConfigService],
  exports: [PaymentConfigService],
})
export class PaymentConfigModule {}
