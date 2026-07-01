import {Prop, Schema, SchemaFactory} from '@nestjs/mongoose';
import {HydratedDocument, Types} from 'mongoose';

export type SubscriptionUsageDocument = HydratedDocument<SubscriptionUsage>;

@Schema({timestamps: true})
export class SubscriptionUsage {
  @Prop({required: true, type: Types.ObjectId, ref: 'User', index: true})
  userId!: Types.ObjectId;

  @Prop({default: '', trim: true})
  subscriptionPlanId!: string;

  @Prop({default: '', trim: true})
  subscriptionPlanName!: string;

  @Prop({required: true, trim: true})
  periodKey!: string;

  @Prop({required: true, trim: true})
  action!: string;

  @Prop({required: true, trim: true})
  messageId!: string;
}

export const SubscriptionUsageSchema =
  SchemaFactory.createForClass(SubscriptionUsage);

SubscriptionUsageSchema.index(
  {userId: 1, action: 1, messageId: 1},
  {unique: true},
);
SubscriptionUsageSchema.index({userId: 1, periodKey: 1, action: 1});
