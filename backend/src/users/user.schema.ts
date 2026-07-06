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

  @Prop({default: false})
  subscriptionPlanNotificationsEnabled!: boolean;

  @Prop({default: 'none', enum: ['full', 'floating_button', 'shortcut_only', 'none']})
  subscriptionPlanMode!: string;

  @Prop({default: 0, min: 0})
  subscriptionUsageLimit!: number;

  @Prop({default: 'none', enum: ['day', 'week', 'month', 'same_day', 'none']})
  subscriptionResetPeriod!: string;

  @Prop({default: '', trim: true})
  activeLoginIp!: string;

  @Prop()
  lastLoginAt?: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);
