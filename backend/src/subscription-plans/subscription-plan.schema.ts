import {Prop, Schema, SchemaFactory} from '@nestjs/mongoose';
import {HydratedDocument} from 'mongoose';

export type SubscriptionPlanDocument = HydratedDocument<SubscriptionPlan>;

@Schema({timestamps: true})
export class SubscriptionPlan {
  @Prop({required: true, trim: true})
  name!: string;

  @Prop({required: true, min: 0})
  price!: number;

  @Prop({default: 'Tháng', trim: true})
  periodLabel!: string;

  @Prop({default: 30, min: 1})
  durationDays!: number;

  @Prop({default: 0, min: 0})
  usageLimit!: number;

  @Prop({default: 'month', enum: ['day', 'month', 'same_day', 'none']})
  resetPeriod!: string;

  @Prop({default: true})
  notificationsEnabled!: boolean;

  @Prop({default: 'full', enum: ['full', 'floating_button', 'shortcut_only']})
  notificationMode!: string;

  @Prop({type: [String], default: []})
  features!: string[];

  @Prop({default: '', trim: true})
  qrImageUrl!: string;

  @Prop({default: '', trim: true})
  confirmCode!: string;

  @Prop({default: '', trim: true})
  contactZaloUrl!: string;

  @Prop({default: true})
  isActive!: boolean;

  @Prop({default: 0})
  sortOrder!: number;
}

export const SubscriptionPlanSchema =
  SchemaFactory.createForClass(SubscriptionPlan);
