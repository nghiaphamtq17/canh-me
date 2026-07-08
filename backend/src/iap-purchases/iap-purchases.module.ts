import {Module} from '@nestjs/common';
import {MongooseModule} from '@nestjs/mongoose';
import {SubscriptionLogsModule} from '../subscription-logs/subscription-logs.module';
import {
  SubscriptionPlan,
  SubscriptionPlanSchema,
} from '../subscription-plans/subscription-plan.schema';
import {User, UserSchema} from '../users/user.schema';
import {IapPurchase, IapPurchaseSchema} from './iap-purchase.schema';
import {IapPurchasesController} from './iap-purchases.controller';
import {IapPurchasesService} from './iap-purchases.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      {name: IapPurchase.name, schema: IapPurchaseSchema},
      {name: SubscriptionPlan.name, schema: SubscriptionPlanSchema},
      {name: User.name, schema: UserSchema},
    ]),
    SubscriptionLogsModule,
  ],
  controllers: [IapPurchasesController],
  providers: [IapPurchasesService],
})
export class IapPurchasesModule {}
