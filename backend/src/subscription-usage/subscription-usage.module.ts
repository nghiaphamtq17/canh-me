import {Module} from '@nestjs/common';
import {MongooseModule} from '@nestjs/mongoose';
import {User, UserSchema} from '../users/user.schema';
import {SubscriptionUsageController} from './subscription-usage.controller';
import {
  SubscriptionUsage,
  SubscriptionUsageSchema,
} from './subscription-usage.schema';
import {SubscriptionUsageService} from './subscription-usage.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      {name: SubscriptionUsage.name, schema: SubscriptionUsageSchema},
      {name: User.name, schema: UserSchema},
    ]),
  ],
  controllers: [SubscriptionUsageController],
  providers: [SubscriptionUsageService],
  exports: [SubscriptionUsageService],
})
export class SubscriptionUsageModule {}
