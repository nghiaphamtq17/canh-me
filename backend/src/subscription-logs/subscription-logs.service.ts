import {Injectable} from '@nestjs/common';
import {InjectModel} from '@nestjs/mongoose';
import {Model, Types} from 'mongoose';
import {
  SubscriptionLog,
  SubscriptionLogAction,
  SubscriptionLogActor,
} from './subscription-log.schema';

type SubscriptionSnapshot = {
  subscriptionStatus?: string;
  subscriptionExpiresAt?: Date | string;
  subscriptionPlanName?: string;
};

@Injectable()
export class SubscriptionLogsService {
  constructor(
    @InjectModel(SubscriptionLog.name)
    private readonly logModel: Model<SubscriptionLog>,
  ) {}

  create(input: {
    userId: string | Types.ObjectId;
    action: SubscriptionLogAction;
    actor: SubscriptionLogActor;
    actorName?: string;
    note?: string;
    before?: SubscriptionSnapshot | null;
    after?: SubscriptionSnapshot | null;
  }) {
    return this.logModel.create({
      userId: this.toObjectId(input.userId),
      action: input.action,
      actor: input.actor,
      actorName: input.actorName,
      note: input.note,
      before: this.normalizeSnapshot(input.before),
      after: this.normalizeSnapshot(input.after),
    });
  }

  listByUser(userId: string | Types.ObjectId, limit = 50) {
    return this.logModel
      .find({userId: this.toObjectId(userId)})
      .sort({createdAt: -1})
      .limit(limit)
      .lean()
      .exec();
  }

  private toObjectId(id: string | Types.ObjectId) {
    return id instanceof Types.ObjectId ? id : new Types.ObjectId(id);
  }

  private normalizeSnapshot(input?: SubscriptionSnapshot | null) {
    if (!input) return undefined;
    return {
      subscriptionStatus: input.subscriptionStatus,
      subscriptionExpiresAt: input.subscriptionExpiresAt
        ? new Date(input.subscriptionExpiresAt)
        : undefined,
      subscriptionPlanName: input.subscriptionPlanName,
    };
  }
}
