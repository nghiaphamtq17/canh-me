import {Module} from '@nestjs/common';
import {ConfigModule, ConfigService} from '@nestjs/config';
import {MongooseModule} from '@nestjs/mongoose';
import {AuthModule} from './auth/auth.module';
import {PaymentConfigModule} from './payment-config/payment-config.module';
import {PaymentReceiptsModule} from './payment-receipts/payment-receipts.module';
import {SettingsModule} from './settings/settings.module';
import {UsersModule} from './users/users.module';
import {ZaloGroupsModule} from './zalo-groups/zalo-groups.module';
import {ZaloSessionsModule} from './zalo-sessions/zalo-sessions.module';
import {AdminModule} from './admin/admin.module';
import {RideHistoryModule} from './ride-history/ride-history.module';
import {SubscriptionPlansModule} from './subscription-plans/subscription-plans.module';
import {SubscriptionUsageModule} from './subscription-usage/subscription-usage.module';

@Module({
  imports: [
    ConfigModule.forRoot({isGlobal: true}),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const uri = config.get<string>('MONGODB_URI');
        if (!uri) {
          throw new Error('Missing required env MONGODB_URI');
        }
        return {
          uri,
          serverSelectionTimeoutMS: 8000,
          connectTimeoutMS: 8000,
          maxPoolSize: 5,
        };
      },
    }),
    UsersModule,
    PaymentConfigModule,
    PaymentReceiptsModule,
    AuthModule,
    SettingsModule,
    ZaloGroupsModule,
    ZaloSessionsModule,
    RideHistoryModule,
    SubscriptionPlansModule,
    SubscriptionUsageModule,
    AdminModule,
  ],
})
export class AppModule {}
