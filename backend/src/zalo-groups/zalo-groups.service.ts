import {Injectable} from '@nestjs/common';
import {InjectModel} from '@nestjs/mongoose';
import {Model, Types} from 'mongoose';
import {SyncZaloGroupsDto} from './dto/sync-zalo-groups.dto';
import {UpdateZaloGroupDto} from './dto/update-zalo-group.dto';
import {ZaloGroup} from './zalo-group.schema';

@Injectable()
export class ZaloGroupsService {
  constructor(
    @InjectModel(ZaloGroup.name)
    private readonly zaloGroupModel: Model<ZaloGroup>,
  ) {}

  listVerified(userId: string) {
    return this.zaloGroupModel
      .find({
        userId: new Types.ObjectId(userId),
        existsInLatestSync: true,
      })
      .sort({title: 1})
      .lean()
      .exec();
  }

  async sync(userId: string, dto: SyncZaloGroupsDto) {
    const ownerId = new Types.ObjectId(userId);
    const now = new Date();
    const incomingIds = dto.groups.map(item => item.id);

    await this.zaloGroupModel.updateMany(
      {userId: ownerId},
      {$set: {existsInLatestSync: false}},
    );

    for (const group of dto.groups) {
      await this.zaloGroupModel.updateOne(
        {userId: ownerId, zaloGroupId: group.id},
        {
          $set: {
            title: group.title,
            avatarUrl: group.avatarUrl || '',
            memberCount: group.memberCount || 0,
            existsInLatestSync: true,
            lastVerifiedAt: now,
          },
          $setOnInsert: {
            userId: ownerId,
            zaloGroupId: group.id,
            isWatching: group.isWatching || false,
          },
        },
        {upsert: true},
      );
    }

    return {
      syncedCount: incomingIds.length,
      groups: await this.listVerified(userId),
    };
  }

  update(userId: string, zaloGroupId: string, dto: UpdateZaloGroupDto) {
    return this.zaloGroupModel
      .findOneAndUpdate(
        {
          userId: new Types.ObjectId(userId),
          zaloGroupId,
          existsInLatestSync: true,
        },
        {$set: dto},
        {new: true},
      )
      .lean()
      .exec();
  }
}
