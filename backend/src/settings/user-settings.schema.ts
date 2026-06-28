import {Prop, Schema, SchemaFactory} from '@nestjs/mongoose';
import {HydratedDocument, Types} from 'mongoose';

export type UserSettingsDocument = HydratedDocument<UserSettings>;

@Schema({timestamps: true})
export class UserSettings {
  @Prop({required: true, unique: true, type: Types.ObjectId, ref: 'User'})
  userId!: Types.ObjectId;

  @Prop({default: 'Em nhận cuốc ạ'})
  replyTemplate!: string;

  @Prop({default: '{group}. {message}'})
  rideSpeechTemplate!: string;

  @Prop({type: [String], default: ['cuốc', 'đón', 'trả', 'đi', 'km']})
  includeKeywords!: string[];

  @Prop({type: [String], default: ['hủy', 'huỷ', 'đã nhận', 'full', 'xong']})
  excludeKeywords!: string[];

  @Prop({default: true})
  notifyOnRide!: boolean;

  @Prop({default: true})
  playRideSound!: boolean;

  @Prop({default: true})
  dedupeNotifications!: boolean;

  @Prop({default: true})
  filterNotifications!: boolean;

  @Prop({default: true})
  readRideNotification!: boolean;

  @Prop({default: 15})
  notificationDuration!: number;

  @Prop({default: 30})
  autoSkipSeconds!: number;

  @Prop({default: 1})
  readSpeed!: number;

  @Prop({default: 12})
  notificationFontSize!: number;

  @Prop({default: false})
  tapToQuickReceive!: boolean;

  @Prop({default: false})
  swipeToReply!: boolean;

  @Prop({default: 'Bên trái'})
  buttonPosition!: string;

  @Prop({default: false})
  autoAccept!: boolean;
}

export const UserSettingsSchema = SchemaFactory.createForClass(UserSettings);
