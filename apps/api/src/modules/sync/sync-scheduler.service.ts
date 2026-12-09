import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { SYNC_QUEUE, SYNC_JOB } from './sync.constants';

@Injectable()
export class SyncSchedulerService implements OnModuleInit {
  private readonly logger = new Logger(SyncSchedulerService.name);

  constructor(@InjectQueue(SYNC_QUEUE) private readonly syncQueue: Queue) {}

  async onModuleInit() {
    try {
      await this.syncQueue.add(
        SYNC_JOB.HOURLY,
        {},
        {
          repeat: { pattern: '0 * * * *' },
          jobId: 'hourly-integration-sync',
          removeOnComplete: true,
        },
      );
      this.logger.log('Hourly integration sync scheduler registered');
    } catch (error) {
      this.logger.warn(
        'Could not register sync scheduler. Is Redis running?',
        error instanceof Error ? error.message : error,
      );
    }
  }
}
