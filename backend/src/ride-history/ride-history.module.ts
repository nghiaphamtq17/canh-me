import {Module} from '@nestjs/common';
import {MongooseModule} from '@nestjs/mongoose';
import {RideHistoryController} from './ride-history.controller';
import {RideHistory, RideHistorySchema} from './ride-history.schema';
import {RideHistoryService} from './ride-history.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      {name: RideHistory.name, schema: RideHistorySchema},
    ]),
  ],
  controllers: [RideHistoryController],
  providers: [RideHistoryService],
})
export class RideHistoryModule {}
