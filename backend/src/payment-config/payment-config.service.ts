import {Injectable} from '@nestjs/common';
import {InjectModel} from '@nestjs/mongoose';
import {Model} from 'mongoose';
import {PaymentConfig} from './payment-config.schema';

export type PaymentConfigInput = Partial<{
  qrImageUrl: string;
  confirmCode: string;
  contactZaloUrl: string;
}>;

@Injectable()
export class PaymentConfigService {
  constructor(
    @InjectModel(PaymentConfig.name)
    private readonly paymentConfigModel: Model<PaymentConfig>,
  ) {}

  get() {
    return this.paymentConfigModel
      .findOneAndUpdate(
        {key: 'global'},
        {$setOnInsert: {key: 'global'}},
        {new: true, upsert: true},
      )
      .lean()
      .exec();
  }

  update(input: PaymentConfigInput) {
    return this.paymentConfigModel
      .findOneAndUpdate(
        {key: 'global'},
        {
          $set: {
            qrImageUrl: input.qrImageUrl?.trim() || '',
            confirmCode: input.confirmCode?.trim() || '',
            contactZaloUrl: input.contactZaloUrl?.trim() || '',
          },
          $setOnInsert: {key: 'global'},
        },
        {new: true, upsert: true},
      )
      .lean()
      .exec();
  }
}
