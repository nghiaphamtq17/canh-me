import {Module} from '@nestjs/common';
import {ConfigModule, ConfigService} from '@nestjs/config';
import {MongooseModule} from '@nestjs/mongoose';
import {AuthModule} from './auth/auth.module';
import {SettingsModule} from './settings/settings.module';
import {UsersModule} from './users/users.module';
import {ZaloGroupsModule} from './zalo-groups/zalo-groups.module';
import {AdminModule} from './admin/admin.module';

@Module({
  imports: [
    ConfigModule.forRoot({isGlobal: true}),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.get<string>('MONGODB_URI'),
      }),
    }),
    UsersModule,
    AuthModule,
    SettingsModule,
    ZaloGroupsModule,
    AdminModule,
  ],
})
export class AppModule {}
