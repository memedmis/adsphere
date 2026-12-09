import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { SCHEDULED_REPORTS_QUEUE, SCHEDULED_REPORTS_JOB } from './scheduled-reports.constants';

@Injectable()
export class ScheduledReportsSchedulerService implements OnModuleInit {
  private readonly logger = new Logger(ScheduledReportsSchedulerService.name);

  constructor(@InjectQueue(SCHEDULED_REPORTS_QUEUE) private readonly queue: Queue) {}

  async onModuleInit() {
    try {
      await this.queue.add(
        SCHEDULED_REPORTS_JOB.RUN_DUE,
        {},
        { repeat: { pattern: '0 * * * *' }, jobId: 'scheduled-reports-hourly', removeOnComplete: true },
      );
      this.logger.log('Scheduled reports checker registered');
    } catch (error) {
      this.logger.warn('Could not register scheduled reports queue', error);
    }
  }
}
