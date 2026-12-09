import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import {
  MONITOR_QUEUE,
  MONITOR_JOB,
  MonitorSiteJobData,
  MonitorPlaywrightJobData,
} from './monitor.constants';
import { MonitorService } from './monitor.service';
import { HealthCheckService } from './services/health-check.service';

@Processor(MONITOR_QUEUE)
export class MonitorProcessor extends WorkerHost {
  private readonly logger = new Logger(MonitorProcessor.name);

  constructor(
    private readonly monitorService: MonitorService,
    private readonly healthCheck: HealthCheckService,
  ) {
    super();
  }

  async process(
    job: Job<MonitorSiteJobData | MonitorPlaywrightJobData | Record<string, never>>,
  ): Promise<unknown> {
    if (process.env.MONITOR_WORKER_ENABLED === 'true' && job.name === MONITOR_JOB.RUN_PLAYWRIGHT) {
      this.logger.debug('Playwright job skipped in API (external worker enabled)');
      return { skipped: true };
    }

    if (job.name === MONITOR_JOB.RUN_ALL_ORGS) {
      return this.monitorService.runAllActiveSites();
    }

    if (job.name === MONITOR_JOB.RUN_SITE) {
      const data = job.data as MonitorSiteJobData;
      this.logger.log(`Running monitor check for site ${data.monitorSiteId}`);
      return this.healthCheck.runSiteCheck(data.monitorSiteId);
    }

    if (job.name === MONITOR_JOB.RUN_PLAYWRIGHT) {
      const data = job.data as MonitorPlaywrightJobData;
      this.logger.log(`Running Playwright check for ${data.url}`);
      return this.healthCheck.runPlaywrightJob(data);
    }

    throw new Error(`Unknown monitor job: ${job.name}`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job, error: Error) {
    this.logger.error(`Monitor job ${job.id} failed: ${error.message}`, error.stack);
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job) {
    this.logger.log(`Monitor job ${job.id} completed (${job.name})`);
  }
}
