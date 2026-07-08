import {Prop, Schema, SchemaFactory} from '@nestjs/mongoose';
import {HydratedDocument, Types} from 'mongoose';

export type IapPurchaseDocument = HydratedDocument<IapPurchase>;

@Schema({timestamps: true})
export class IapPurchase {
  @Prop({required: true, type: Types.ObjectId, ref: 'User', index: true})
  userId!: Types.ObjectId;

  @Prop({required: true, type: Types.ObjectId, ref: 'SubscriptionPlan', index: true})
  planId!: Types.ObjectId;

  @Prop({required: true, trim: true})
  planName!: string;

  @Prop({required: true, trim: true, index: true})
  productId!: string;

  @Prop({required: true, enum: ['ios', 'android']})
  platform!: 'ios' | 'android';

  @Prop({required: true, trim: true, index: true})
  transactionId!: string;

  @Prop({default: '', trim: true})
  purchaseToken!: string;

  @Prop({default: 'verified', enum: ['verified', 'accepted_unverified']})
  verificationStatus!: 'verified' | 'accepted_unverified';

  @Prop({type: Object})
  rawPurchase?: Record<string, unknown>;
}

export const IapPurchaseSchema = SchemaFactory.createForClass(IapPurchase);

IapPurchaseSchema.index({platform: 1, transactionId: 1}, {unique: true});
