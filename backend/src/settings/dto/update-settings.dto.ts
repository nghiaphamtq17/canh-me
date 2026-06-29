import {
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class UpdateSettingsDto {
  @IsOptional()
  @IsString()
  replyTemplate?: string;

  @IsOptional()
  @IsString()
  rideSpeechTemplate?: string;

  @IsOptional()
  @IsArray()
  @IsString({each: true})
  includeKeywords?: string[];

  @IsOptional()
  @IsArray()
  @IsString({each: true})
  excludeKeywords?: string[];

  @IsOptional()
  @IsBoolean()
  notifyOnRide?: boolean;

  @IsOptional()
  @IsBoolean()
  playRideSound?: boolean;

  @IsOptional()
  @IsIn(['default', 'beep', 'silent', 'custom'])
  notificationSoundType?: string;

  @IsOptional()
  @IsString()
  notificationSoundName?: string;

  @IsOptional()
  @IsBoolean()
  dedupeNotifications?: boolean;

  @IsOptional()
  @IsBoolean()
  showImagePreview?: boolean;

  @IsOptional()
  @IsBoolean()
  showVoiceMessage?: boolean;

  @IsOptional()
  @IsBoolean()
  filterNotifications?: boolean;

  @IsOptional()
  @IsBoolean()
  readRideNotification?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(5)
  @Max(60)
  notificationDuration?: number;

  @IsOptional()
  @IsNumber()
  @Min(5)
  @Max(120)
  autoSkipSeconds?: number;

  @IsOptional()
  @IsNumber()
  @Min(0.5)
  @Max(2)
  readSpeed?: number;

  @IsOptional()
  @IsNumber()
  @Min(10)
  @Max(32)
  notificationFontSize?: number;

  @IsOptional()
  @IsBoolean()
  tapToQuickReceive?: boolean;

  @IsOptional()
  @IsBoolean()
  swipeToReply?: boolean;

  @IsOptional()
  @IsIn(['Bên trái', 'Bên phải'])
  buttonPosition?: string;

  @IsOptional()
  @IsBoolean()
  autoAccept?: boolean;
}
