import {Prop, Schema, SchemaFactory} from '@nestjs/mongoose';
import {HydratedDocument, Types} from 'mongoose';

export type ZaloGroupDocument = HydratedDocument<ZaloGroup>;

@Schema({timestamps: true})
export class ZaloGroup {
  @Prop({required: true, type: Types.ObjectId, ref: 'User', index: true})
  userId!: Types.ObjectId;

  @Prop({default: 'default', index: true, trim: true})
  zaloAccountId!: string;

  @Prop({default: '', trim: true})
  zaloAccountName!: string;

  @Prop({default: ''})
  zaloAccountAvatar!: string;

  @Prop({required: true, index: true})
  zaloGroupId!: string;

  @Prop({required: true})
  title!: string;

  @Prop({default: ''})
  avatarUrl!: string;

  @Prop({default: 0})
  memberCount!: number;

  @Prop({default: false})
  isWatching!: boolean;

  @Prop({default: true})
  existsInLatestSync!: boolean;

  @Prop({required: true})
  lastVerifiedAt!: Date;
}

export const ZaloGroupSchema = SchemaFactory.createForClass(ZaloGroup);
ZaloGroupSchema.index(
  {userId: 1, zaloAccountId: 1, zaloGroupId: 1},
  {unique: true},
);
