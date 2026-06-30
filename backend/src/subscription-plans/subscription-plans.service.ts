import {Injectable, NotFoundException} from '@nestjs/common';
import {InjectModel} from '@nestjs/mongoose';
import {Model, Types} from 'mongoose';
import {SubscriptionPlan} from './subscription-plan.schema';

export type PlanInput = Partial<{
  name: string;
  price: number;
  periodLabel: string;
  durationDays: number;
  usageLimit: number;
  resetPeriod: string;
  notificationsEnabled: boolean;
  notificationMode: string;
  features: string[];
  qrImageUrl: string;
  confirmCode: string;
  contactZaloUrl: string;
  isActive: boolean;
  sortOrder: number;
}>;

const DEFAULT_PLANS: PlanInput[] = [
  {
    name: '30 lượt/Tháng',
    price: 109000,
    periodLabel: 'Tháng',
    durationDays: 30,
    usageLimit: 30,
    resetPeriod: 'month',
    notificationMode: 'full',
    features: [
      'Trong 30 ngày mỗi tính năng có 30 lượt sử dụng',
      'Không reset số lượt mỗi ngày',
    ],
    sortOrder: 10,
  },
  {
    name: '20 lượt/Ngày',
    price: 269000,
    periodLabel: 'Tháng',
    durationDays: 30,
    usageLimit: 20,
    resetPeriod: 'day',
    notificationMode: 'full',
    features: ['Mỗi tính năng có 20 lượt sử dụng', 'Reset số lượt sử dụng mỗi ngày'],
    sortOrder: 20,
  },
  {
    name: '50 lượt/Ngày',
    price: 549000,
    periodLabel: 'Tháng',
    durationDays: 30,
    usageLimit: 50,
    resetPeriod: 'day',
    notificationMode: 'full',
    features: ['Mỗi tính năng có 50 lượt sử dụng', 'Reset số lượt sử dụng mỗi ngày'],
    sortOrder: 30,
  },
  {
    name: 'Chỉ dùng nút nhận',
    price: 169000,
    periodLabel: 'Tháng',
    durationDays: 30,
    usageLimit: 15,
    resetPeriod: 'day',
    notificationMode: 'floating_button',
    features: ['Nút nhận có 15 lượt sử dụng', 'Reset số lượt sử dụng mỗi ngày'],
    sortOrder: 40,
  },
  {
    name: 'Chỉ dùng phím tắt trả lời',
    price: 169000,
    periodLabel: 'Tháng',
    durationDays: 30,
    usageLimit: 15,
    resetPeriod: 'day',
    notificationMode: 'shortcut_only',
    features: ['Phím tắt trả lời có 15 lượt sử dụng', 'Reset số lượt sử dụng mỗi ngày'],
    sortOrder: 50,
  },
  {
    name: 'Thêm 10 lượt',
    price: 15000,
    periodLabel: 'Ngày',
    durationDays: 1,
    usageLimit: 10,
    resetPeriod: 'same_day',
    notificationMode: 'full',
    features: ['Mỗi tính năng có 10 lượt sử dụng', 'Hạn sử dụng đến 24h cùng ngày'],
    sortOrder: 60,
  },
  {
    name: 'Thêm 30 lượt',
    price: 35000,
    periodLabel: 'Ngày',
    durationDays: 1,
    usageLimit: 30,
    resetPeriod: 'same_day',
    notificationMode: 'full',
    features: ['Mỗi tính năng có 30 lượt sử dụng', 'Hạn sử dụng đến 24h cùng ngày'],
    sortOrder: 70,
  },
];

@Injectable()
export class SubscriptionPlansService {
  constructor(
    @InjectModel(SubscriptionPlan.name)
    private readonly planModel: Model<SubscriptionPlan>,
  ) {}

  async list(activeOnly = false) {
    await this.ensureDefaults();
    return this.planModel
      .find(activeOnly ? {isActive: true} : {})
      .sort({sortOrder: 1, price: 1})
      .lean()
      .exec();
  }

  async findById(planId: string) {
    if (!Types.ObjectId.isValid(planId)) {
      throw new NotFoundException('Gói không hợp lệ.');
    }
    const plan = await this.planModel.findById(planId).lean().exec();
    if (!plan) throw new NotFoundException('Không tìm thấy gói.');
    return plan;
  }

  async create(input: PlanInput) {
    const plan = await this.planModel.create(this.cleanInput(input));
    return plan.toObject();
  }

  async update(planId: string, input: PlanInput) {
    if (!Types.ObjectId.isValid(planId)) {
      throw new NotFoundException('Gói không hợp lệ.');
    }
    const plan = await this.planModel
      .findByIdAndUpdate(planId, {$set: this.cleanInput(input)}, {new: true})
      .lean()
      .exec();
    if (!plan) throw new NotFoundException('Không tìm thấy gói.');
    return plan;
  }

  async remove(planId: string) {
    if (!Types.ObjectId.isValid(planId)) {
      throw new NotFoundException('Gói không hợp lệ.');
    }
    const deleted = await this.planModel.findByIdAndDelete(planId).lean().exec();
    if (!deleted) throw new NotFoundException('Không tìm thấy gói.');
    return {ok: true};
  }

  private async ensureDefaults() {
    const count = await this.planModel.countDocuments().exec();
    if (count > 0) return;
    await this.planModel.insertMany(DEFAULT_PLANS);
  }

  private cleanInput(input: PlanInput) {
    return {
      ...input,
      name: input.name?.trim(),
      periodLabel: input.periodLabel?.trim(),
      qrImageUrl: input.qrImageUrl?.trim(),
      confirmCode: input.confirmCode?.trim(),
      contactZaloUrl: input.contactZaloUrl?.trim(),
      features: Array.isArray(input.features)
        ? input.features.map(item => String(item).trim()).filter(Boolean)
        : undefined,
    };
  }
}
