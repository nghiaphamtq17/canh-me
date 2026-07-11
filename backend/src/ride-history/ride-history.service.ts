import {Injectable} from '@nestjs/common';
import {InjectModel} from '@nestjs/mongoose';
import {Model, Types} from 'mongoose';
import {CreateRideHistoryDto} from './dto/create-ride-history.dto';
import {RideHistory} from './ride-history.schema';

@Injectable()
export class RideHistoryService {
  constructor(
    @InjectModel(RideHistory.name)
    private readonly rideHistoryModel: Model<RideHistory>,
  ) {}

  async list(userId: string, page = 1, limit = 20) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(50, Math.max(5, Number(limit) || 20));
    const query = {userId: new Types.ObjectId(userId)};
    const [items, total] = await Promise.all([
      this.rideHistoryModel
        .find(query)
        .sort({messageCreatedAt: -1, createdAt: -1})
        .skip((safePage - 1) * safeLimit)
        .limit(safeLimit)
        .lean()
        .exec(),
      this.rideHistoryModel.countDocuments(query).exec(),
    ]);

    return {
      items,
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    };
  }

  create(userId: string, dto: CreateRideHistoryDto) {
    const createdAt =
      typeof dto.createdAt === 'number' && Number.isFinite(dto.createdAt)
        ? new Date(dto.createdAt)
        : new Date();

    return this.rideHistoryModel
      .findOneAndUpdate(
        {
          userId: new Types.ObjectId(userId),
          messageId: dto.messageId,
        },
        {
          $set: {
            replyText: dto.replyText || '',
          },
          $setOnInsert: {
            userId: new Types.ObjectId(userId),
            messageId: dto.messageId,
            conversationId: dto.conversationId,
            conversationTitle: dto.conversationTitle,
            senderName: dto.senderName || '',
            senderId: dto.senderId || '',
            text: dto.text,
            replyText: dto.replyText || '',
            msgType: dto.msgType || '',
            messageCreatedAt: createdAt,
          },
        },
        {new: true, upsert: true},
      )
      .lean()
      .exec();
  }
}
