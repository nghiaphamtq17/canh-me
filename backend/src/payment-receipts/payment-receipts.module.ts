import {Module} from '@nestjs/common';
import {MongooseModule} from '@nestjs/mongoose';
import {
  PaymentReceipt,
  PaymentReceiptSchema,
} from './payment-receipt.schema';
import {
  SubscriptionPlan,
  SubscriptionPlanSchema,
} from '../subscription-plans/subscription-plan.schema';
import {User, UserSchema} from '../users/user.schema';
import {PaymentReceiptsController} from './payment-receipts.controller';
import {PaymentReceiptsService} from './payment-receipts.service';
import {MiniAppPaymentReceiptsController} from './mini-app-payment-receipts.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      {name: PaymentReceipt.name, schema: PaymentReceiptSchema},
      {name: SubscriptionPlan.name, schema: SubscriptionPlanSchema},
      {name: User.name, schema: UserSchema},
    ]),
  ],
  controllers: [PaymentReceiptsController, MiniAppPaymentReceiptsController],
  providers: [PaymentReceiptsService],
  exports: [PaymentReceiptsService],
})
export class PaymentReceiptsModule {}
