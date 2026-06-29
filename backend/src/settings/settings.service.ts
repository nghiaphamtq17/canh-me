import {Injectable} from '@nestjs/common';
import {InjectModel} from '@nestjs/mongoose';
import {Model, Types} from 'mongoose';
import {DefaultUserSettings} from './default-user-settings.schema';
import {UpdateSettingsDto} from './dto/update-settings.dto';
import {DEFAULT_USER_SETTINGS, UserSettings} from './user-settings.schema';

const DEFAULT_SETTINGS_KEY = 'global';

@Injectable()
export class SettingsService {
  constructor(
    @InjectModel(UserSettings.name)
    private readonly settingsModel: Model<UserSettings>,
    @InjectModel(DefaultUserSettings.name)
    private readonly defaultSettingsModel: Model<DefaultUserSettings>,
  ) {}

  getOrCreate(userId: string) {
    return this.getOrCreateByObjectId(new Types.ObjectId(userId));
  }

  async getOrCreateByObjectId(userId: Types.ObjectId) {
    const defaults = await this.getDefaultSettings();
    return this.settingsModel
      .findOneAndUpdate(
        {userId},
        {$setOnInsert: {userId, ...this.stripDefaultMeta(defaults)}},
        {new: true, upsert: true},
      )
      .lean()
      .exec();
  }

  async createForNewUser(userId: Types.ObjectId) {
    const defaults = await this.getDefaultSettings();
    return this.settingsModel
      .findOneAndUpdate(
        {userId},
        {$setOnInsert: {userId, ...this.stripDefaultMeta(defaults)}},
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

  async getDefaultSettings() {
    const settings = await this.defaultSettingsModel
      .findOneAndUpdate(
        {key: DEFAULT_SETTINGS_KEY},
        {$setOnInsert: {key: DEFAULT_SETTINGS_KEY, ...DEFAULT_USER_SETTINGS}},
        {new: true, upsert: true},
      )
      .lean()
      .exec();
    return {...DEFAULT_USER_SETTINGS, ...settings, key: DEFAULT_SETTINGS_KEY};
  }

  updateDefaultSettings(dto: UpdateSettingsDto) {
    return this.defaultSettingsModel
      .findOneAndUpdate(
        {key: DEFAULT_SETTINGS_KEY},
        {
          $set: dto,
          $setOnInsert: {key: DEFAULT_SETTINGS_KEY},
        },
        {new: true, upsert: true},
      )
      .lean()
      .exec();
  }

  private stripDefaultMeta(defaults: Partial<DefaultUserSettings>) {
    const settings = {
      ...(defaults as Partial<DefaultUserSettings> & {
        _id?: unknown;
        __v?: number;
        createdAt?: Date;
        updatedAt?: Date;
      }),
    };
    delete settings.key;
    delete settings._id;
    delete settings.__v;
    delete settings.createdAt;
    delete settings.updatedAt;
    return settings;
  }
}
