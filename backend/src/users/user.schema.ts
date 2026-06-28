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
}

export const UserSchema = SchemaFactory.createForClass(User);
