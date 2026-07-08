import {Prop, Schema, SchemaFactory} from '@nestjs/mongoose';
import {HydratedDocument, Types} from 'mongoose';

export type SubscriptionLogDocument = HydratedDocument<SubscriptionLog>;

export type SubscriptionLogActor = 'system' | 'user' | 'admin';
export type SubscriptionLogAction =
  | 'registered_trial'
  | 'renewed'
  | 'admin_updated'
  | 'iap_purchased';

@Schema({timestamps: true})
export class SubscriptionLog {
  @Prop({required: true, type: Types.ObjectId, ref: 'User', index: true})
  userId!: Types.ObjectId;

  @Prop({
    required: true,
    enum: ['registered_trial', 'renewed', 'admin_updated', 'iap_purchased'],
  })
  action!: SubscriptionLogAction;

  @Prop({required: true, enum: ['system', 'user', 'admin']})
  actor!: SubscriptionLogActor;

  @Prop({trim: true})
  actorName?: string;

  @Prop({trim: true})
  note?: string;

  @Prop({type: Object})
  before?: {
    subscriptionStatus?: string;
    subscriptionExpiresAt?: Date;
    subscriptionPlanName?: string;
  };

  @Prop({type: Object})
  after?: {
    subscriptionStatus?: string;
    subscriptionExpiresAt?: Date;
    subscriptionPlanName?: string;
  };
}

export const SubscriptionLogSchema =
  SchemaFactory.createForClass(SubscriptionLog);

SubscriptionLogSchema.index({userId: 1, createdAt: -1});
