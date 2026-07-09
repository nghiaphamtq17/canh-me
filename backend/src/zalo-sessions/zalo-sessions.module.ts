import {Module} from '@nestjs/common';
import {MongooseModule} from '@nestjs/mongoose';
import {ZaloSession, ZaloSessionSchema} from './zalo-session.schema';
import {ZaloSessionsController} from './zalo-sessions.controller';
import {ZaloSessionsService} from './zalo-sessions.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      {name: ZaloSession.name, schema: ZaloSessionSchema},
    ]),
  ],
  controllers: [ZaloSessionsController],
  providers: [ZaloSessionsService],
})
export class ZaloSessionsModule {}
