import {Module} from '@nestjs/common';
import {MongooseModule} from '@nestjs/mongoose';
import {
  DefaultUserSettings,
  DefaultUserSettingsSchema,
} from './default-user-settings.schema';
import {UserSettings, UserSettingsSchema} from './user-settings.schema';
import {SettingsController} from './settings.controller';
import {SettingsService} from './settings.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      {name: DefaultUserSettings.name, schema: DefaultUserSettingsSchema},
      {name: UserSettings.name, schema: UserSettingsSchema},
    ]),
  ],
  controllers: [SettingsController],
  providers: [SettingsService],
  exports: [SettingsService],
})
export class SettingsModule {}
