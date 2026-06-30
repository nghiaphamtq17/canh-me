import {Controller, Get} from '@nestjs/common';
import {SubscriptionPlansService} from './subscription-plans.service';

@Controller('subscription-plans')
export class SubscriptionPlansController {
  constructor(private readonly subscriptionPlans: SubscriptionPlansService) {}

  @Get()
  listActivePlans() {
    return this.subscriptionPlans.list(true);
  }
}
