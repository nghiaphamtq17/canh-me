import {Prop, Schema, SchemaFactory} from '@nestjs/mongoose';
import {HydratedDocument, Types} from 'mongoose';

export type UserSettingsDocument = HydratedDocument<UserSettings>;

export const DEFAULT_USER_SETTINGS = {
  replyTemplate: 'Em nhận cuốc ạ',
  rideSpeechTemplate: '{group}. {message}',
  includeKeywords: ['cuốc', 'đón', 'trả', 'đi', 'km'],
  excludeKeywords: ['hủy', 'huỷ', 'đã nhận', 'full', 'xong'],
  notifyOnRide: true,
  playRideSound: true,
  notificationSoundType: 'default',
  notificationSoundName: '',
  dedupeNotifications: true,
  showImagePreview: true,
  showVoiceMessage: true,
  filterNotifications: true,
  readRideNotification: true,
  notificationDuration: 15,
  autoSkipSeconds: 30,
  readSpeed: 1,
  notificationFontSize: 12,
  tapToQuickReceive: false,
  swipeToReply: false,
  buttonPosition: 'Bên trái',
  autoAccept: false,
} as const;

@Schema({timestamps: true})
export class UserSettings {
  @Prop({required: true, unique: true, type: Types.ObjectId, ref: 'User'})
  userId!: Types.ObjectId;

  @Prop({default: DEFAULT_USER_SETTINGS.replyTemplate})
  replyTemplate!: string;

  @Prop({default: DEFAULT_USER_SETTINGS.rideSpeechTemplate})
  rideSpeechTemplate!: string;

  @Prop({type: [String], default: DEFAULT_USER_SETTINGS.includeKeywords})
  includeKeywords!: string[];

  @Prop({type: [String], default: DEFAULT_USER_SETTINGS.excludeKeywords})
  excludeKeywords!: string[];

  @Prop({default: DEFAULT_USER_SETTINGS.notifyOnRide})
  notifyOnRide!: boolean;

  @Prop({default: DEFAULT_USER_SETTINGS.playRideSound})
  playRideSound!: boolean;

  @Prop({default: DEFAULT_USER_SETTINGS.notificationSoundType})
  notificationSoundType!: string;

  @Prop({default: DEFAULT_USER_SETTINGS.notificationSoundName})
  notificationSoundName!: string;

  @Prop({default: DEFAULT_USER_SETTINGS.dedupeNotifications})
  dedupeNotifications!: boolean;

  @Prop({default: DEFAULT_USER_SETTINGS.showImagePreview})
  showImagePreview!: boolean;

  @Prop({default: DEFAULT_USER_SETTINGS.showVoiceMessage})
  showVoiceMessage!: boolean;

  @Prop({default: DEFAULT_USER_SETTINGS.filterNotifications})
  filterNotifications!: boolean;

  @Prop({default: DEFAULT_USER_SETTINGS.readRideNotification})
  readRideNotification!: boolean;

  @Prop({default: DEFAULT_USER_SETTINGS.notificationDuration})
  notificationDuration!: number;

  @Prop({default: DEFAULT_USER_SETTINGS.autoSkipSeconds})
  autoSkipSeconds!: number;

  @Prop({default: DEFAULT_USER_SETTINGS.readSpeed})
  readSpeed!: number;

  @Prop({default: DEFAULT_USER_SETTINGS.notificationFontSize})
  notificationFontSize!: number;

  @Prop({default: DEFAULT_USER_SETTINGS.tapToQuickReceive})
  tapToQuickReceive!: boolean;

  @Prop({default: DEFAULT_USER_SETTINGS.swipeToReply})
  swipeToReply!: boolean;

  @Prop({default: DEFAULT_USER_SETTINGS.buttonPosition})
  buttonPosition!: string;

  @Prop({default: DEFAULT_USER_SETTINGS.autoAccept})
  autoAccept!: boolean;
}

export const UserSettingsSchema = SchemaFactory.createForClass(UserSettings);
