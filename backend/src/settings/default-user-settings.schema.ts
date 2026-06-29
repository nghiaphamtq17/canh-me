import {Prop, Schema, SchemaFactory} from '@nestjs/mongoose';
import {HydratedDocument} from 'mongoose';
import {DEFAULT_USER_SETTINGS} from './user-settings.schema';

export type DefaultUserSettingsDocument = HydratedDocument<DefaultUserSettings>;

@Schema({timestamps: true})
export class DefaultUserSettings {
  @Prop({required: true, unique: true, default: 'global'})
  key!: string;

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

export const DefaultUserSettingsSchema =
  SchemaFactory.createForClass(DefaultUserSettings);
