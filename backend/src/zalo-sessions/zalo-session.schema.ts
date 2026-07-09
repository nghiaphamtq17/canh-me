import {Prop, Schema, SchemaFactory} from '@nestjs/mongoose';
import {HydratedDocument, Types} from 'mongoose';

export type ZaloSessionDocument = HydratedDocument<ZaloSession>;

@Schema({timestamps: true})
export class ZaloSession {
  @Prop({required: true, type: Types.ObjectId, ref: 'User', unique: true, index: true})
  userId!: Types.ObjectId;

  @Prop({default: '', trim: true})
  zaloAccountId!: string;

  @Prop({default: '', trim: true})
  zaloAccountName!: string;

  @Prop({default: ''})
  zaloAccountAvatar!: string;

  @Prop({required: true})
  encryptedCredentials!: string;

  @Prop({required: true})
  credentialUpdatedAt!: Date;

  @Prop()
  lastRestoredAt?: Date;

  @Prop({default: ''})
  lastRestoreError!: string;
}

export const ZaloSessionSchema = SchemaFactory.createForClass(ZaloSession);
