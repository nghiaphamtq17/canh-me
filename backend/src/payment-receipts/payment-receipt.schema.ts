import {Prop, Schema, SchemaFactory} from '@nestjs/mongoose';
import {HydratedDocument, Types} from 'mongoose';

export type PaymentReceiptDocument = HydratedDocument<PaymentReceipt>;

@Schema({timestamps: true})
export class PaymentReceipt {
  @Prop({type: Types.ObjectId, required: true, index: true})
  userId!: Types.ObjectId;

  @Prop({required: true, trim: true})
  userPhone!: string;

  @Prop({required: true, trim: true})
  userFullName!: string;

  @Prop({required: true, trim: true})
  planId!: string;

  @Prop({required: true, trim: true})
  planName!: string;

  @Prop({required: true, min: 0})
  planPrice!: number;

  @Prop({default: 'pending', enum: ['pending', 'approved', 'rejected']})
  status!: string;

  @Prop({required: true})
  receiptImageDataUrl!: string;

  @Prop({default: '', trim: true})
  note!: string;
}

export const PaymentReceiptSchema =
  SchemaFactory.createForClass(PaymentReceipt);
