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

type ReceiptUser = Pick<User, 'phone' | 'fullName'> & {_id?: unknown};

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
      throw new BadRequestException('Tai khoan khong hop le.');
    }
    const user = await this.userModel.findById(userId).lean().exec();
    if (!user) throw new NotFoundException('Khong tim thay tai khoan.');
    return this.createForUser(user, input);
  }

  async createForPhone(phone: string, input: CreatePaymentReceiptInput) {
    const normalizedPhone = phone.trim();
    const user = await this.userModel.findOne({phone: normalizedPhone}).lean().exec();
    if (!user) throw new NotFoundException('Khong tim thay tai khoan.');
    return this.createForUser(user, input);
  }

  private async createForUser(user: ReceiptUser, input: CreatePaymentReceiptInput) {
    if (!user._id || !Types.ObjectId.isValid(String(user._id))) {
      throw new BadRequestException('Tai khoan khong hop le.');
    }
    if (!input.planId || !Types.ObjectId.isValid(input.planId)) {
      throw new BadRequestException('Goi thanh toan khong hop le.');
    }
    const image = String(input.receiptImageDataUrl || '');
    if (!/^data:image\/(png|jpe?g|webp);base64,/i.test(image)) {
      throw new BadRequestException('Anh bien lai khong hop le.');
    }
    if (image.length > 6_000_000) {
      throw new BadRequestException('Anh bien lai qua lon.');
    }

    const plan = await this.planModel.findById(input.planId).lean().exec();
    if (!plan) throw new NotFoundException('Khong tim thay goi.');

    const receipt = await this.receiptModel.create({
      userId: new Types.ObjectId(String(user._id)),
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
