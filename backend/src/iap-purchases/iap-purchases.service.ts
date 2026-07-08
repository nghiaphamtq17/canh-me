import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {ConfigService} from '@nestjs/config';
import {InjectModel} from '@nestjs/mongoose';
import {Model, Types} from 'mongoose';
import {SubscriptionLogAction} from '../subscription-logs/subscription-log.schema';
import {SubscriptionLogsService} from '../subscription-logs/subscription-logs.service';
import {SubscriptionPlan} from '../subscription-plans/subscription-plan.schema';
import {User} from '../users/user.schema';
import {VerifyIapPurchaseDto} from './dto/verify-iap-purchase.dto';
import {IapPurchase} from './iap-purchase.schema';

@Injectable()
export class IapPurchasesService {
  constructor(
    @InjectModel(IapPurchase.name)
    private readonly iapPurchaseModel: Model<IapPurchase>,
    @InjectModel(SubscriptionPlan.name)
    private readonly planModel: Model<SubscriptionPlan>,
    @InjectModel(User.name)
    private readonly userModel: Model<User>,
    private readonly config: ConfigService,
    private readonly subscriptionLogs: SubscriptionLogsService,
  ) {}

  async verifyAndApply(userId: string, dto: VerifyIapPurchaseDto) {
    if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(dto.planId)) {
      throw new BadRequestException('Thông tin mua gói không hợp lệ.');
    }
    if (!dto.transactionId?.trim()) {
      throw new BadRequestException('Thiếu mã giao dịch IAP.');
    }

    const [user, plan, existing] = await Promise.all([
      this.userModel.findById(userId).exec(),
      this.planModel.findById(dto.planId).lean().exec(),
      this.iapPurchaseModel
        .findOne({platform: dto.platform, transactionId: dto.transactionId})
        .lean()
        .exec(),
    ]);
    if (!user) throw new NotFoundException('Không tìm thấy tài khoản.');
    if (!plan || !plan.isActive) throw new NotFoundException('Không tìm thấy gói đang mở bán.');
    if (!plan.iapProductId) {
      throw new BadRequestException('Gói này chưa cấu hình IAP Product ID.');
    }
    if (plan.iapProductId !== dto.productId) {
      throw new BadRequestException('Product ID không khớp với gói đã chọn.');
    }
    if (existing) {
      if (String(existing.userId) !== String(user._id)) {
        throw new ConflictException('Giao dịch IAP đã được dùng cho tài khoản khác.');
      }
      return {alreadyApplied: true, purchase: existing, user};
    }

    const verificationStatus = await this.verifyStorePurchase(dto);
    const before = {
      subscriptionExpiresAt: user.subscriptionExpiresAt,
      subscriptionPlanName: user.subscriptionPlanName,
      subscriptionStatus: user.subscriptionStatus,
    };
    const expiresAt = this.calculateNextExpiry(user.subscriptionExpiresAt, plan.durationDays || 30);

    user.subscriptionStatus = 'active';
    user.subscriptionExpiresAt = expiresAt;
    user.subscriptionPlanId = String(plan._id);
    user.subscriptionPlanName = plan.name;
    user.subscriptionPlanNotificationsEnabled = plan.notificationsEnabled ?? true;
    user.subscriptionPlanMode = plan.notificationMode || 'full';
    user.subscriptionUsageLimit = plan.usageLimit || 0;
    user.subscriptionResetPeriod = plan.resetPeriod || 'none';

    const [purchase] = await Promise.all([
      this.iapPurchaseModel.create({
        userId: user._id,
        planId: plan._id,
        planName: plan.name,
        productId: dto.productId,
        platform: dto.platform,
        transactionId: dto.transactionId,
        purchaseToken: dto.purchaseToken || '',
        rawPurchase: dto.rawPurchase || {},
        verificationStatus,
      }),
      user.save(),
    ]);

    await this.subscriptionLogs.create({
      userId: user._id,
      action: 'iap_purchased' as SubscriptionLogAction,
      actor: 'user',
      actorName: user.phone,
      note: `IAP ${dto.platform}: ${dto.productId}`,
      before,
      after: {
        subscriptionExpiresAt: user.subscriptionExpiresAt,
        subscriptionPlanName: user.subscriptionPlanName,
        subscriptionStatus: user.subscriptionStatus,
      },
    });

    return {
      alreadyApplied: false,
      purchase: purchase.toObject(),
      user,
    };
  }

  private async verifyStorePurchase(dto: VerifyIapPurchaseDto) {
    const acceptUnverified =
      this.config.get<string>('IAP_ACCEPT_UNVERIFIED', 'false') === 'true' ||
      this.config.get<string>('NODE_ENV', 'development') !== 'production';
    if (!acceptUnverified) {
      throw new ForbiddenException(
        'Backend chưa cấu hình xác thực IAP production. Hãy cấu hình Apple/Google server verification hoặc bật IAP_ACCEPT_UNVERIFIED cho sandbox.',
      );
    }
    if (dto.platform === 'android' && !dto.purchaseToken) {
      throw new BadRequestException('Thiếu purchase token Android.');
    }
    if (dto.platform === 'ios' && !dto.purchaseToken && !dto.transactionId) {
      throw new BadRequestException('Thiếu transaction token iOS.');
    }
    return 'accepted_unverified' as const;
  }

  private calculateNextExpiry(current: Date | string | undefined, durationDays: number) {
    const now = new Date();
    const currentTime = current ? new Date(current).getTime() : 0;
    const base = currentTime > now.getTime() ? new Date(currentTime) : now;
    base.setDate(base.getDate() + Math.max(durationDays, 1));
    return base;
  }
}
