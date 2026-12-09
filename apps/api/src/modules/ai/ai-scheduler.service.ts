import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { AI_JOB, AI_QUEUE } from './ai.constants';

@Injectable()
export class AiSchedulerService implements OnModuleInit {
  private readonly logger = new Logger(AiSchedulerService.name);

  constructor(@InjectQueue(AI_QUEUE) private readonly aiQueue: Queue) {}

  async onModuleInit() {
    try {
      await this.aiQueue.add(
        AI_JOB.MORNING,
        {},
        {
          repeat: { pattern: '0 7 * * *' },
          jobId: 'morning-ai-report',
          removeOnComplete: true,
        },
      );
      this.logger.log('Morning AI report scheduler registered (07:00 daily)');
    } catch (error) {
      this.logger.warn(
        'Could not register AI scheduler. Is Redis running?',
        error instanceof Error ? error.message : error,
      );
    }
  }
}
