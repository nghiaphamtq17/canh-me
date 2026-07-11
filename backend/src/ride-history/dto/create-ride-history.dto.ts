import {IsNumber, IsOptional, IsString} from 'class-validator';

export class CreateRideHistoryDto {
  @IsString()
  messageId!: string;

  @IsString()
  conversationId!: string;

  @IsString()
  conversationTitle!: string;

  @IsOptional()
  @IsString()
  senderName?: string;

  @IsOptional()
  @IsString()
  senderId?: string;

  @IsString()
  text!: string;

  @IsOptional()
  @IsString()
  replyText?: string;

  @IsOptional()
  @IsString()
  msgType?: string;

  @IsOptional()
  @IsNumber()
  createdAt?: number;
}
