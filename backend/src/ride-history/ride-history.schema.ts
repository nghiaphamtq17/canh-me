import {Prop, Schema, SchemaFactory} from '@nestjs/mongoose';
import {HydratedDocument, Types} from 'mongoose';

export type RideHistoryDocument = HydratedDocument<RideHistory>;

@Schema({timestamps: true})
export class RideHistory {
  @Prop({required: true, index: true, type: Types.ObjectId, ref: 'User'})
  userId!: Types.ObjectId;

  @Prop({required: true, trim: true})
  messageId!: string;

  @Prop({required: true, trim: true})
  conversationId!: string;

  @Prop({required: true, trim: true})
  conversationTitle!: string;

  @Prop({trim: true, default: ''})
  senderName!: string;

  @Prop({trim: true, default: ''})
  senderId!: string;

  @Prop({required: true, trim: true})
  text!: string;

  @Prop({trim: true, default: ''})
  replyText!: string;

  @Prop({trim: true, default: ''})
  msgType!: string;

  @Prop({required: true})
  messageCreatedAt!: Date;
}

export const RideHistorySchema = SchemaFactory.createForClass(RideHistory);

RideHistorySchema.index({userId: 1, messageId: 1}, {unique: true});
RideHistorySchema.index({userId: 1, messageCreatedAt: -1});
