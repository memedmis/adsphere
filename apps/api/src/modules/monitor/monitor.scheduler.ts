import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { MONITOR_QUEUE, MONITOR_JOB } from './monitor.constants';

@Injectable()
export class MonitorSchedulerService implements OnModuleInit {
  private readonly logger = new Logger(MonitorSchedulerService.name);

  constructor(@InjectQueue(MONITOR_QUEUE) private readonly monitorQueue: Queue) {}

  async onModuleInit() {
    try {
      await this.monitorQueue.add(
        MONITOR_JOB.RUN_ALL_ORGS,
        {},
        {
          repeat: { pattern: '*/30 * * * *' },
          jobId: 'monitor-check-all-orgs',
          removeOnComplete: true,
        },
      );
      this.logger.log('Monitor check scheduler registered (every 30 minutes)');
    } catch (error) {
      this.logger.warn(
        'Could not register monitor scheduler. Is Redis running?',
        error instanceof Error ? error.message : error,
      );
    }
  }
}
