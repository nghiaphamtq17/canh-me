import {Injectable} from '@nestjs/common';
import {InjectModel} from '@nestjs/mongoose';
import {Model, Types} from 'mongoose';
import {UpdateSettingsDto} from './dto/update-settings.dto';
import {UserSettings} from './user-settings.schema';

@Injectable()
export class SettingsService {
  constructor(
    @InjectModel(UserSettings.name)
    private readonly settingsModel: Model<UserSettings>,
  ) {}

  getOrCreate(userId: string) {
    return this.settingsModel
      .findOneAndUpdate(
        {userId: new Types.ObjectId(userId)},
        {$setOnInsert: {userId: new Types.ObjectId(userId)}},
        {new: true, upsert: true},
      )
      .lean()
      .exec();
  }

  update(userId: string, dto: UpdateSettingsDto) {
    return this.settingsModel
      .findOneAndUpdate(
        {userId: new Types.ObjectId(userId)},
        {$set: dto, $setOnInsert: {userId: new Types.ObjectId(userId)}},
        {new: true, upsert: true},
      )
      .lean()
      .exec();
  }
}
