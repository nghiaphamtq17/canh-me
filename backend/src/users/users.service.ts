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

  findByPhone(phone: string): Promise<UserDocument | null> {
    return this.userModel.findOne({phone}).exec();
  }

  findById(userId: string | Types.ObjectId): Promise<UserDocument | null> {
    return this.userModel.findById(userId).exec();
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
}
