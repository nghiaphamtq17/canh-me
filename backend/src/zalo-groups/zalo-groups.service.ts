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

  listVerified(userId: string, zaloAccountId?: string) {
    const filter: Record<string, unknown> = {
      userId: new Types.ObjectId(userId),
      existsInLatestSync: true,
    };
    if (zaloAccountId) filter.zaloAccountId = zaloAccountId;
    return this.zaloGroupModel
      .find(filter)
      .sort({title: 1})
      .lean()
      .exec();
  }

  async sync(userId: string, dto: SyncZaloGroupsDto) {
    const ownerId = new Types.ObjectId(userId);
    const now = new Date();
    const incomingIds = dto.groups.map(item => item.id);
    const zaloAccountId = dto.zaloAccountId || 'default';

    await this.zaloGroupModel.updateMany(
      {userId: ownerId, zaloAccountId},
      {$set: {existsInLatestSync: false}},
    );

    for (const group of dto.groups) {
      await this.zaloGroupModel.updateOne(
        {userId: ownerId, zaloAccountId, zaloGroupId: group.id},
        {
          $set: {
            zaloAccountName: dto.zaloAccountName || '',
            zaloAccountAvatar: dto.zaloAccountAvatar || '',
            title: group.title,
            avatarUrl: group.avatarUrl || '',
            memberCount: group.memberCount || 0,
            existsInLatestSync: true,
            lastVerifiedAt: now,
          },
          $setOnInsert: {
            userId: ownerId,
            zaloAccountId,
            zaloGroupId: group.id,
            isWatching: group.isWatching || false,
          },
        },
        {upsert: true},
      );
    }

    return {
      syncedCount: incomingIds.length,
      groups: await this.listVerified(userId, zaloAccountId),
    };
  }

  async clearLinkedGroups(userId: string, zaloAccountId?: string) {
    if (!zaloAccountId) {
      return {deletedCount: 0};
    }
    const result = await this.zaloGroupModel
      .deleteMany({
        userId: new Types.ObjectId(userId),
        zaloAccountId,
      })
      .exec();
    return {deletedCount: result.deletedCount || 0};
  }

  update(userId: string, zaloGroupId: string, dto: UpdateZaloGroupDto, zaloAccountId = 'default') {
    return this.zaloGroupModel
      .findOneAndUpdate(
        {
          userId: new Types.ObjectId(userId),
          zaloAccountId,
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
