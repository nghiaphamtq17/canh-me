import {Module} from '@nestjs/common';
import {MongooseModule} from '@nestjs/mongoose';
import {
  SubscriptionLog,
  SubscriptionLogSchema,
} from './subscription-log.schema';
import {SubscriptionLogsService} from './subscription-logs.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      {name: SubscriptionLog.name, schema: SubscriptionLogSchema},
    ]),
  ],
  providers: [SubscriptionLogsService],
  exports: [SubscriptionLogsService],
})
export class SubscriptionLogsModule {}
