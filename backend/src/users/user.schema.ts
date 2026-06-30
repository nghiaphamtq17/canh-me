import {Prop, Schema, SchemaFactory} from '@nestjs/mongoose';
import {HydratedDocument} from 'mongoose';

export type UserDocument = HydratedDocument<User>;

@Schema({timestamps: true})
export class User {
  @Prop({required: true, unique: true, trim: true})
  phone!: string;

  @Prop({required: true, trim: true})
  fullName!: string;

  @Prop({required: true})
  passwordHash!: string;

  @Prop({default: 'trial'})
  subscriptionStatus!: 'trial' | 'active' | 'expired';

  @Prop({required: true})
  subscriptionExpiresAt!: Date;

  @Prop({default: '', trim: true})
  subscriptionPlanId!: string;

  @Prop({default: '', trim: true})
  subscriptionPlanName!: string;

  @Prop({default: true})
  subscriptionPlanNotificationsEnabled!: boolean;

  @Prop({default: 'full', enum: ['full', 'floating_button', 'shortcut_only']})
  subscriptionPlanMode!: string;

  @Prop({default: 0, min: 0})
  subscriptionUsageLimit!: number;

  @Prop({default: 'none', enum: ['day', 'month', 'same_day', 'none']})
  subscriptionResetPeriod!: string;
}

export const UserSchema = SchemaFactory.createForClass(User);
