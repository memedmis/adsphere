import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { AiService } from './ai.service';
import { AI_JOB, AI_QUEUE } from './ai.constants';

@Processor(AI_QUEUE)
export class AiProcessor extends WorkerHost {
  private readonly logger = new Logger(AiProcessor.name);

  constructor(private readonly aiService: AiService) {
    super();
  }

  async process(job: Job): Promise<void> {
    if (job.name === AI_JOB.MORNING) {
      this.logger.log('Running morning AI reports');
      await this.aiService.runMorningReports();
    }
  }
}
