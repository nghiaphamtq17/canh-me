import {Prop, Schema, SchemaFactory} from '@nestjs/mongoose';
import {HydratedDocument} from 'mongoose';

export type PaymentConfigDocument = HydratedDocument<PaymentConfig>;

@Schema({timestamps: true})
export class PaymentConfig {
  @Prop({required: true, unique: true, default: 'global'})
  key!: string;

  @Prop({default: '', trim: true})
  qrImageUrl!: string;

  @Prop({default: '', trim: true})
  confirmCode!: string;

  @Prop({default: '', trim: true})
  contactZaloUrl!: string;
}

export const PaymentConfigSchema = SchemaFactory.createForClass(PaymentConfig);
