import {ConflictException, Injectable} from '@nestjs/common';
import {InjectModel} from '@nestjs/mongoose';
import {Model, Types} from 'mongoose';
import {User, UserDocument} from './user.schema';

@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private readonly userModel: Model<User>) {}

  async create(input: {
    phone: string;
    fullName: string;
    passwordHash: string;
    subscriptionExpiresAt: Date;
  }): Promise<UserDocument> {
    const exists = await this.userModel.exists({phone: input.phone});
    if (exists) throw new ConflictException('Số điện thoại đã được đăng ký.');
    return this.userModel.create(input);
  }

  async findByPhone(phone: string): Promise<UserDocument | null> {
    const user = await this.userModel.findOne({phone}).exec();
    return this.normalizeExpiredSubscription(user);
  }

  async findById(userId: string | Types.ObjectId): Promise<UserDocument | null> {
    const user = await this.userModel.findById(userId).exec();
    return this.normalizeExpiredSubscription(user);
  }

  renewSubscription(userId: string, days = 30): Promise<UserDocument | null> {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + days);
    return this.userModel
      .findByIdAndUpdate(
        userId,
        {
          $set: {
            subscriptionStatus: 'active',
            subscriptionExpiresAt: expiresAt,
          },
        },
        {new: true},
      )
      .exec();
  }

  updateLoginIp(userId: string | Types.ObjectId, activeLoginIp: string) {
    return this.userModel
      .findByIdAndUpdate(
        userId,
        {$set: {activeLoginIp, lastLoginAt: new Date()}},
        {new: true},
      )
      .exec();
  }

  private async normalizeExpiredSubscription(
    user: UserDocument | null,
  ): Promise<UserDocument | null> {
    if (!user) return null;
    const expiresAt = user.subscriptionExpiresAt
      ? new Date(user.subscriptionExpiresAt).getTime()
      : 0;
    const shouldDowngrade =
      user.subscriptionStatus !== 'trial' &&
      user.subscriptionStatus !== 'expired' &&
      expiresAt > 0 &&
      expiresAt <= Date.now();
    const shouldLockTrial =
      user.subscriptionStatus === 'trial' &&
      user.subscriptionPlanNotificationsEnabled !== false;
    if (!shouldDowngrade && !shouldLockTrial) return user;

    user.subscriptionStatus = 'trial';
    user.subscriptionPlanId = '';
    user.subscriptionPlanName = '';
    user.subscriptionPlanNotificationsEnabled = false;
    user.subscriptionPlanMode = 'none';
    user.subscriptionUsageLimit = 0;
    user.subscriptionResetPeriod = 'none';
    await user.save();
    return user;
  }
}
