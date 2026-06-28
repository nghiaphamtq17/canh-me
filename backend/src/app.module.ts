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
      useFactory: (config: ConfigService) => {
        const uri = config.get<string>('MONGODB_URI');
        if (!uri) {
          throw new Error('Missing required env MONGODB_URI');
        }
        return {
          uri,
          lazyConnection: true,
          serverSelectionTimeoutMS: 8000,
          connectTimeoutMS: 8000,
          bufferCommands: false,
          maxPoolSize: 5,
        };
      },
    }),
    UsersModule,
    AuthModule,
    SettingsModule,
    ZaloGroupsModule,
    AdminModule,
  ],
})
export class AppModule {}
