import {Module} from '@nestjs/common';
import {MongooseModule} from '@nestjs/mongoose';
import {
  SubscriptionPlan,
  SubscriptionPlanSchema,
} from './subscription-plan.schema';
import {SubscriptionPlansController} from './subscription-plans.controller';
import {SubscriptionPlansService} from './subscription-plans.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      {name: SubscriptionPlan.name, schema: SubscriptionPlanSchema},
    ]),
  ],
  controllers: [SubscriptionPlansController],
  providers: [SubscriptionPlansService],
  exports: [SubscriptionPlansService],
})
export class SubscriptionPlansModule {}
