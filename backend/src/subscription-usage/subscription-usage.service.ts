import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {InjectModel} from '@nestjs/mongoose';
import {Model, Types} from 'mongoose';
import {User} from '../users/user.schema';
import {SubscriptionUsage} from './subscription-usage.schema';

const ACTION_REPLY = 'reply';

@Injectable()
export class SubscriptionUsageService {
  constructor(
    @InjectModel(SubscriptionUsage.name)
    private readonly usageModel: Model<SubscriptionUsage>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
  ) {}

  async getSummary(userId: string) {
    const user = await this.getUser(userId);
    const limit = Number(user.subscriptionUsageLimit || 0);
    const periodKey = this.getPeriodKey(user.subscriptionResetPeriod || 'none');
    const used = await this.countUsage(user._id, periodKey);
    return this.toSummary(user, periodKey, used, limit);
  }

  async consume(userId: string, messageId: string) {
    if (!messageId.trim()) {
      throw new BadRequestException('Thiếu mã tin nhắn cần tính lượt.');
    }
    const user = await this.getUser(userId);
    const limit = Number(user.subscriptionUsageLimit || 0);
    const periodKey = this.getPeriodKey(user.subscriptionResetPeriod || 'none');
    const existing = await this.usageModel
      .findOne({userId: user._id, action: ACTION_REPLY, messageId})
      .lean()
      .exec();
    if (existing) {
      const used = await this.countUsage(user._id, periodKey);
      return {
        ...this.toSummary(user, periodKey, used, limit),
        consumed: false,
        duplicate: true,
      };
    }

    const used = await this.countUsage(user._id, periodKey);
    if (limit > 0 && used >= limit) {
      throw new ForbiddenException('Gói hiện tại đã hết lượt sử dụng.');
    }

    await this.usageModel.create({
      userId: user._id,
      subscriptionPlanId: user.subscriptionPlanId || '',
      subscriptionPlanName: user.subscriptionPlanName || '',
      periodKey,
      action: ACTION_REPLY,
      messageId,
    });
    return {
      ...this.toSummary(user, periodKey, used + 1, limit),
      consumed: true,
      duplicate: false,
    };
  }

  private async getUser(userId: string) {
    const user = await this.userModel.findById(userId).exec();
    if (!user) throw new NotFoundException('Không tìm thấy tài khoản.');
    return user;
  }

  private countUsage(userId: Types.ObjectId, periodKey: string) {
    return this.usageModel
      .countDocuments({userId, periodKey, action: ACTION_REPLY})
      .exec();
  }

  private toSummary(
    user: User,
    periodKey: string,
    used: number,
    limit: number,
  ) {
    return {
      planId: user.subscriptionPlanId || '',
      planName: user.subscriptionPlanName || '',
      resetPeriod: user.subscriptionResetPeriod || 'none',
      periodKey,
      used,
      limit,
      remaining: limit > 0 ? Math.max(0, limit - used) : null,
      unlimited: limit <= 0,
    };
  }

  private getPeriodKey(resetPeriod: string) {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    if (resetPeriod === 'day' || resetPeriod === 'same_day') {
      return `${year}-${month}-${day}`;
    }
    if (resetPeriod === 'week') {
      const monday = new Date(now);
      const offset = (monday.getDay() + 6) % 7;
      monday.setDate(monday.getDate() - offset);
      const weekMonth = String(monday.getMonth() + 1).padStart(2, '0');
      const weekDay = String(monday.getDate()).padStart(2, '0');
      return `${monday.getFullYear()}-W-${weekMonth}-${weekDay}`;
    }
    if (resetPeriod === 'month') {
      return `${year}-${month}`;
    }
    return 'lifetime';
  }
}
