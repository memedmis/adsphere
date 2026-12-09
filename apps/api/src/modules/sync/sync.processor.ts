import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { SYNC_QUEUE, SYNC_JOB, SyncAccountJobData } from './sync.constants';
import { SyncOrchestratorService } from './sync-orchestrator.service';

@Processor(SYNC_QUEUE)
export class SyncProcessor extends WorkerHost {
  private readonly logger = new Logger(SyncProcessor.name);

  constructor(private readonly syncOrchestrator: SyncOrchestratorService) {
    super();
  }

  async process(job: Job<SyncAccountJobData | Record<string, never>>): Promise<unknown> {
    if (job.name === SYNC_JOB.HOURLY) {
      return this.syncOrchestrator.syncAllActiveAccounts();
    }

    if (job.name === SYNC_JOB.ACCOUNT) {
      const data = job.data as SyncAccountJobData;
      this.logger.log(`Syncing account ${data.connectedAccountId} (${data.provider})`);
      return this.syncOrchestrator.syncAccount(data.connectedAccountId, data.triggeredBy);
    }

    throw new Error(`Unknown sync job: ${job.name}`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job, error: Error) {
    this.logger.error(`Sync job ${job.id} failed: ${error.message}`, error.stack);
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job) {
    this.logger.log(`Sync job ${job.id} completed (${job.name})`);
  }
}
