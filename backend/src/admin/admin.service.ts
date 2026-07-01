import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {ConfigService} from '@nestjs/config';
import {InjectModel} from '@nestjs/mongoose';
import {createHmac, timingSafeEqual} from 'crypto';
import {Model, Types} from 'mongoose';
import {
  PaymentConfigInput,
  PaymentConfigService,
} from '../payment-config/payment-config.service';
import {PaymentReceiptsService} from '../payment-receipts/payment-receipts.service';
import {SettingsService} from '../settings/settings.service';
import {UserSettings} from '../settings/user-settings.schema';
import {SubscriptionLogsService} from '../subscription-logs/subscription-logs.service';
import {
  PlanInput,
  SubscriptionPlansService,
} from '../subscription-plans/subscription-plans.service';
import {SubscriptionUsageService} from '../subscription-usage/subscription-usage.service';
import {User} from '../users/user.schema';
import {ZaloGroup} from '../zalo-groups/zalo-group.schema';

type AdminLogin = {
  username?: string;
  password?: string;
};

type AdminUserUpdate = {
  fullName?: string;
  subscriptionStatus?: 'trial' | 'active' | 'expired';
  subscriptionExpiresAt?: string;
  subscriptionPlanId?: string;
};

type AdminSettingsUpdate = Partial<{
  replyTemplate: string;
  rideSpeechTemplate: string;
  includeKeywords: string[];
  excludeKeywords: string[];
  notifyOnRide: boolean;
  playRideSound: boolean;
  notificationSoundType: string;
  notificationSoundName: string;
  dedupeNotifications: boolean;
  showImagePreview: boolean;
  showVoiceMessage: boolean;
  filterNotifications: boolean;
  readRideNotification: boolean;
  notificationDuration: number;
  autoSkipSeconds: number;
  readSpeed: number;
  notificationFontSize: number;
  tapToQuickReceive: boolean;
  swipeToReply: boolean;
  buttonPosition: string;
  autoAccept: boolean;
}>;

@Injectable()
export class AdminService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(UserSettings.name)
    private readonly settingsModel: Model<UserSettings>,
    @InjectModel(ZaloGroup.name) private readonly groupModel: Model<ZaloGroup>,
    private readonly paymentConfig: PaymentConfigService,
    private readonly paymentReceipts: PaymentReceiptsService,
    private readonly settingsService: SettingsService,
    private readonly subscriptionLogs: SubscriptionLogsService,
    private readonly subscriptionPlans: SubscriptionPlansService,
    private readonly subscriptionUsage: SubscriptionUsageService,
    private readonly config: ConfigService,
  ) {}

  login(input: AdminLogin) {
    const username = this.config.get<string>('ADMIN_USERNAME', 'admin123');
    const password = this.config.get<string>('ADMIN_PASSWORD', 'admin123');
    if (input.username !== username || input.password !== password) {
      throw new UnauthorizedException('Sai tài khoản admin hoặc mật khẩu.');
    }
    return {
      accessToken: this.signAdminToken(username),
      username,
    };
  }

  assertAdmin(authHeader?: string) {
    const token = authHeader?.replace(/^Bearer\s+/i, '').trim();
    if (!token || !this.verifyAdminToken(token)) {
      throw new UnauthorizedException('Phiên admin không hợp lệ.');
    }
  }

  async overview() {
    await this.downgradeExpiredSubscriptions();
    const now = new Date();
    const [totalUsers, activeUsers, expiredUsers, linkedGroups, watchingGroups] =
      await Promise.all([
        this.userModel.countDocuments(),
        this.userModel.countDocuments({
          subscriptionStatus: 'active',
          subscriptionExpiresAt: {$gte: now},
        }),
        this.userModel.countDocuments({
          $or: [
            {subscriptionStatus: 'expired'},
            {subscriptionExpiresAt: {$lt: now}},
          ],
        }),
        this.groupModel.countDocuments({existsInLatestSync: true}),
        this.groupModel.countDocuments({
          existsInLatestSync: true,
          isWatching: true,
        }),
      ]);
    return {totalUsers, activeUsers, expiredUsers, linkedGroups, watchingGroups};
  }

  async listUsers() {
    await this.downgradeExpiredSubscriptions();
    const users = await this.userModel
      .find()
      .sort({createdAt: -1})
      .lean()
      .exec();
    const userIds = users.map(user => user._id);
    const groupStats = await this.groupModel.aggregate<{
      _id: Types.ObjectId;
      totalGroups: number;
      watchingGroups: number;
    }>([
      {$match: {userId: {$in: userIds}, existsInLatestSync: true}},
      {
        $group: {
          _id: '$userId',
          totalGroups: {$sum: 1},
          watchingGroups: {$sum: {$cond: ['$isWatching', 1, 0]}},
        },
      },
    ]);
    const statsByUser = new Map(groupStats.map(item => [String(item._id), item]));
    return users.map(user => ({
      id: String(user._id),
      phone: user.phone,
      fullName: user.fullName,
      subscriptionStatus: user.subscriptionStatus,
      subscriptionExpiresAt: user.subscriptionExpiresAt,
      subscriptionPlanId: user.subscriptionPlanId || '',
      subscriptionPlanName: user.subscriptionPlanName || '',
      subscriptionPlanNotificationsEnabled:
        user.subscriptionPlanNotificationsEnabled ?? true,
      subscriptionPlanMode: user.subscriptionPlanMode || 'full',
      createdAt: (user as {createdAt?: Date}).createdAt,
      totalGroups: statsByUser.get(String(user._id))?.totalGroups ?? 0,
      watchingGroups: statsByUser.get(String(user._id))?.watchingGroups ?? 0,
    }));
  }

  async getUserDetail(userId: string) {
    const ownerId = this.toObjectId(userId);
    const user = await this.userModel.findById(ownerId).lean().exec();
    if (!user) throw new NotFoundException('Không tìm thấy tài khoản.');
    const [settings, groups, subscriptionLogs, usageSummary] = await Promise.all([
      this.settingsModel
        .findOneAndUpdate(
          {userId: ownerId},
          {$setOnInsert: {userId: ownerId}},
          {new: true, upsert: true},
        )
        .lean()
        .exec(),
      this.groupModel
        .find({userId: ownerId})
        .sort({existsInLatestSync: -1, title: 1})
        .lean()
        .exec(),
      this.subscriptionLogs.listByUser(ownerId),
      this.subscriptionUsage.getSummary(String(ownerId)),
    ]);

    return {
      user: {
        id: String(user._id),
        phone: user.phone,
        fullName: user.fullName,
        subscriptionStatus: user.subscriptionStatus,
        subscriptionExpiresAt: user.subscriptionExpiresAt,
        subscriptionPlanId: user.subscriptionPlanId || '',
        subscriptionPlanName: user.subscriptionPlanName || '',
        subscriptionPlanNotificationsEnabled:
          user.subscriptionPlanNotificationsEnabled ?? true,
        subscriptionPlanMode: user.subscriptionPlanMode || 'full',
        subscriptionUsageLimit: user.subscriptionUsageLimit || 0,
        subscriptionResetPeriod: user.subscriptionResetPeriod || 'none',
        createdAt: (user as {createdAt?: Date}).createdAt,
        updatedAt: (user as {updatedAt?: Date}).updatedAt,
      },
      settings,
      groups: groups.map(group => ({
        id: String(group._id),
        zaloGroupId: group.zaloGroupId,
        title: group.title,
        avatarUrl: group.avatarUrl,
        memberCount: group.memberCount,
        isWatching: group.isWatching,
        existsInLatestSync: group.existsInLatestSync,
        lastVerifiedAt: group.lastVerifiedAt,
      })),
      subscriptionLogs: subscriptionLogs.map(log => ({
        id: String(log._id),
        action: log.action,
        actor: log.actor,
        actorName: log.actorName,
        note: log.note,
        before: log.before,
        after: log.after,
        createdAt: (log as {createdAt?: Date}).createdAt,
      })),
      usageSummary,
    };
  }

  async updateUser(userId: string, input: AdminUserUpdate) {
    const ownerId = this.toObjectId(userId);
    const before = await this.userModel.findById(ownerId).lean().exec();
    if (!before) throw new NotFoundException('Không tìm thấy tài khoản.');
    const update: Record<string, unknown> = {};
    if (typeof input.fullName === 'string') update.fullName = input.fullName.trim();
    if (input.subscriptionStatus) {
      update.subscriptionStatus = input.subscriptionStatus;
    }
    if (input.subscriptionExpiresAt) {
      update.subscriptionExpiresAt = new Date(input.subscriptionExpiresAt);
    }
    let selectedPlanDurationDays = 0;
    if (typeof input.subscriptionPlanId === 'string') {
      if (input.subscriptionPlanId) {
        const plan = await this.subscriptionPlans.findById(input.subscriptionPlanId);
        update.subscriptionPlanId = String(plan._id);
        update.subscriptionPlanName = plan.name;
        update.subscriptionPlanNotificationsEnabled =
          plan.notificationsEnabled ?? true;
        update.subscriptionPlanMode = plan.notificationMode || 'full';
        update.subscriptionUsageLimit = plan.usageLimit || 0;
        update.subscriptionResetPeriod = plan.resetPeriod || 'none';
        selectedPlanDurationDays = plan.durationDays || 30;
        if (input.subscriptionStatus !== 'expired') {
          update.subscriptionStatus = 'active';
        }
      } else {
        update.subscriptionPlanId = '';
        update.subscriptionPlanName = '';
        update.subscriptionPlanNotificationsEnabled = false;
        update.subscriptionPlanMode = 'none';
        update.subscriptionUsageLimit = 0;
        update.subscriptionResetPeriod = 'none';
        if (input.subscriptionStatus === 'active') {
          update.subscriptionStatus = 'trial';
        }
      }
    }
    if (update.subscriptionStatus === 'active' && selectedPlanDurationDays > 0) {
      const expiresAt =
        update.subscriptionExpiresAt instanceof Date
          ? update.subscriptionExpiresAt
          : before.subscriptionExpiresAt;
      if (!expiresAt || new Date(expiresAt).getTime() <= Date.now()) {
        const nextExpiresAt = new Date();
        nextExpiresAt.setDate(nextExpiresAt.getDate() + selectedPlanDurationDays);
        update.subscriptionExpiresAt = nextExpiresAt;
      }
    }
    const user = await this.userModel
      .findByIdAndUpdate(ownerId, {$set: update}, {new: true})
      .lean()
      .exec();
    if (!user) throw new NotFoundException('Không tìm thấy tài khoản.');
    const changedSubscription =
      before.subscriptionStatus !== user.subscriptionStatus
      || new Date(before.subscriptionExpiresAt).getTime()
        !== new Date(user.subscriptionExpiresAt).getTime()
      || (before.subscriptionPlanId || '') !== (user.subscriptionPlanId || '');
    if (changedSubscription) {
      await this.subscriptionLogs.create({
        userId: ownerId,
        action: 'admin_updated',
        actor: 'admin',
        actorName: this.config.get<string>('ADMIN_USERNAME', 'admin123'),
        note: 'Admin cập nhật trạng thái gói hoặc hạn sử dụng.',
        before: {
          subscriptionStatus: before.subscriptionStatus,
          subscriptionExpiresAt: before.subscriptionExpiresAt,
          subscriptionPlanName: before.subscriptionPlanName,
        },
        after: {
          subscriptionStatus: user.subscriptionStatus,
          subscriptionExpiresAt: user.subscriptionExpiresAt,
          subscriptionPlanName: user.subscriptionPlanName,
        },
      });
    }
    return this.getUserDetail(String(user._id));
  }

  async updateSettings(userId: string, input: AdminSettingsUpdate) {
    const ownerId = this.toObjectId(userId);
    const settings = await this.settingsModel
      .findOneAndUpdate(
        {userId: ownerId},
        {$set: input, $setOnInsert: {userId: ownerId}},
        {new: true, upsert: true},
      )
      .lean()
      .exec();
    return settings;
  }

  getDefaultSettings() {
    return this.settingsService.getDefaultSettings();
  }

  updateDefaultSettings(input: AdminSettingsUpdate) {
    return this.settingsService.updateDefaultSettings(input);
  }

  getPaymentConfig() {
    return this.paymentConfig.get();
  }

  updatePaymentConfig(input: PaymentConfigInput) {
    return this.paymentConfig.update(input);
  }

  listPaymentReceipts() {
    return this.paymentReceipts.listRecent();
  }

  private downgradeExpiredSubscriptions() {
    return this.userModel
      .updateMany(
        {
          subscriptionStatus: 'active',
          subscriptionExpiresAt: {$lte: new Date()},
        },
        {
          $set: {
            subscriptionStatus: 'trial',
            subscriptionPlanId: '',
            subscriptionPlanName: '',
            subscriptionPlanNotificationsEnabled: false,
            subscriptionPlanMode: 'none',
            subscriptionUsageLimit: 0,
            subscriptionResetPeriod: 'none',
          },
        },
      )
      .exec();
  }

  listPlans() {
    return this.subscriptionPlans.list(false);
  }

  createPlan(input: PlanInput) {
    return this.subscriptionPlans.create(input);
  }

  updatePlan(planId: string, input: PlanInput) {
    return this.subscriptionPlans.update(planId, input);
  }

  removePlan(planId: string) {
    return this.subscriptionPlans.remove(planId);
  }

  async updateGroup(userId: string, zaloGroupId: string, input: {isWatching?: boolean}) {
    const group = await this.groupModel
      .findOneAndUpdate(
        {userId: this.toObjectId(userId), zaloGroupId},
        {$set: {isWatching: Boolean(input.isWatching)}},
        {new: true},
      )
      .lean()
      .exec();
    if (!group) throw new NotFoundException('Không tìm thấy nhóm Zalo.');
    return group;
  }

  private toObjectId(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('ID không hợp lệ.');
    }
    return new Types.ObjectId(id);
  }

  private signAdminToken(username: string) {
    const payload = Buffer.from(
      JSON.stringify({username, iat: Date.now()}),
    ).toString('base64url');
    const signature = this.signature(payload);
    return `${payload}.${signature}`;
  }

  private verifyAdminToken(token: string) {
    const [payload, signature] = token.split('.');
    if (!payload || !signature) return false;
    const expected = this.signature(payload);
    return this.safeEqual(signature, expected);
  }

  private signature(payload: string) {
    const secret = this.config.get<string>('ADMIN_SECRET')
      || this.config.get<string>('JWT_SECRET')
      || 'canh-me-admin-secret';
    return createHmac('sha256', secret).update(payload).digest('base64url');
  }

  private safeEqual(left: string, right: string) {
    const a = Buffer.from(left);
    const b = Buffer.from(right);
    return a.length === b.length && timingSafeEqual(a, b);
  }
}
