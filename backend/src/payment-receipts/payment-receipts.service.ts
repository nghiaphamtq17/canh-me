import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {InjectModel} from '@nestjs/mongoose';
import {Model, Types} from 'mongoose';
import {SubscriptionPlan} from '../subscription-plans/subscription-plan.schema';
import {User} from '../users/user.schema';
import {PaymentReceipt} from './payment-receipt.schema';

export type CreatePaymentReceiptInput = {
  planId?: string;
  receiptImageDataUrl?: string;
  note?: string;
};

@Injectable()
export class PaymentReceiptsService {
  constructor(
    @InjectModel(PaymentReceipt.name)
    private readonly receiptModel: Model<PaymentReceipt>,
    @InjectModel(User.name)
    private readonly userModel: Model<User>,
    @InjectModel(SubscriptionPlan.name)
    private readonly planModel: Model<SubscriptionPlan>,
  ) {}

  async create(userId: string, input: CreatePaymentReceiptInput) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('Tài khoản không hợp lệ.');
    }
    if (!input.planId || !Types.ObjectId.isValid(input.planId)) {
      throw new BadRequestException('Gói thanh toán không hợp lệ.');
    }
    const image = String(input.receiptImageDataUrl || '');
    if (!/^data:image\/(png|jpe?g|webp);base64,/i.test(image)) {
      throw new BadRequestException('Ảnh biên lai không hợp lệ.');
    }
    if (image.length > 6_000_000) {
      throw new BadRequestException('Ảnh biên lai quá lớn.');
    }

    const [user, plan] = await Promise.all([
      this.userModel.findById(userId).lean().exec(),
      this.planModel.findById(input.planId).lean().exec(),
    ]);
    if (!user) throw new NotFoundException('Không tìm thấy tài khoản.');
    if (!plan) throw new NotFoundException('Không tìm thấy gói.');

    const receipt = await this.receiptModel.create({
      userId: new Types.ObjectId(userId),
      userPhone: user.phone,
      userFullName: user.fullName,
      planId: String(plan._id),
      planName: plan.name,
      planPrice: plan.price,
      receiptImageDataUrl: image,
      note: input.note?.trim() || '',
    });
    return receipt.toObject();
  }

  listRecent(limit = 40) {
    return this.receiptModel
      .find()
      .sort({createdAt: -1})
      .limit(Math.min(Math.max(limit, 1), 100))
      .lean()
      .exec();
  }
}
