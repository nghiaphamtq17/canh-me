import {Module} from '@nestjs/common';
import {MongooseModule} from '@nestjs/mongoose';
import {ZaloGroup, ZaloGroupSchema} from './zalo-group.schema';
import {ZaloGroupsController} from './zalo-groups.controller';
import {ZaloGroupsService} from './zalo-groups.service';

@Module({
  imports: [
    MongooseModule.forFeature([{name: ZaloGroup.name, schema: ZaloGroupSchema}]),
  ],
  controllers: [ZaloGroupsController],
  providers: [ZaloGroupsService],
})
export class ZaloGroupsModule {}
