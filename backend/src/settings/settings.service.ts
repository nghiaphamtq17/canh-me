import {Injectable} from '@nestjs/common';
import {InjectModel} from '@nestjs/mongoose';
import {Model, Types} from 'mongoose';
import {UpdateSettingsDto} from './dto/update-settings.dto';
import {DEFAULT_USER_SETTINGS, UserSettings} from './user-settings.schema';

@Injectable()
export class SettingsService {
  constructor(
    @InjectModel(UserSettings.name)
    private readonly settingsModel: Model<UserSettings>,
  ) {}

  getOrCreate(userId: string) {
    return this.getOrCreateByObjectId(new Types.ObjectId(userId));
  }

  getOrCreateByObjectId(userId: Types.ObjectId) {
    return this.settingsModel
      .findOneAndUpdate(
        {userId},
        {$setOnInsert: {userId, ...DEFAULT_USER_SETTINGS}},
        {new: true, upsert: true},
      )
      .lean()
      .exec();
  }

  update(userId: string, dto: UpdateSettingsDto) {
    const insertDefaults = {...DEFAULT_USER_SETTINGS};
    for (const key of Object.keys(dto) as Array<keyof typeof insertDefaults>) {
      delete insertDefaults[key];
    }
    return this.settingsModel
      .findOneAndUpdate(
        {userId: new Types.ObjectId(userId)},
        {
          $set: dto,
          $setOnInsert: {
            userId: new Types.ObjectId(userId),
            ...insertDefaults,
          },
        },
        {new: true, upsert: true},
      )
      .lean()
      .exec();
  }
}
