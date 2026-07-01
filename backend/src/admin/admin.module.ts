import {Module} from '@nestjs/common';
import {MongooseModule} from '@nestjs/mongoose';
import {PaymentConfigModule} from '../payment-config/payment-config.module';
import {PaymentReceiptsModule} from '../payment-receipts/payment-receipts.module';
import {SettingsModule} from '../settings/settings.module';
import {UserSettings, UserSettingsSchema} from '../settings/user-settings.schema';
import {SubscriptionLogsModule} from '../subscription-logs/subscription-logs.module';
import {SubscriptionPlansModule} from '../subscription-plans/subscription-plans.module';
import {SubscriptionUsageModule} from '../subscription-usage/subscription-usage.module';
import {User, UserSchema} from '../users/user.schema';
import {ZaloGroup, ZaloGroupSchema} from '../zalo-groups/zalo-group.schema';
import {AdminController} from './admin.controller';
import {AdminService} from './admin.service';

@Module({
  imports: [
    SettingsModule,
    PaymentConfigModule,
    PaymentReceiptsModule,
    SubscriptionLogsModule,
    SubscriptionPlansModule,
    SubscriptionUsageModule,
    MongooseModule.forFeature([
      {name: User.name, schema: UserSchema},
      {name: UserSettings.name, schema: UserSettingsSchema},
      {name: ZaloGroup.name, schema: ZaloGroupSchema},
    ]),
  ],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
