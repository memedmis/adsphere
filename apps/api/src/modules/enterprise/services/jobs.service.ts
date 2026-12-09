import { Injectable, Optional } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { SYNC_QUEUE } from '@/modules/sync/sync.constants';
import { AI_QUEUE } from '@/modules/ai/ai.constants';
import { SCHEDULED_REPORTS_QUEUE } from '@/modules/scheduled-reports/scheduled-reports.constants';

@Injectable()
export class JobsService {
  constructor(
    @Optional() @InjectQueue(SYNC_QUEUE) private readonly syncQueue: Queue | null,
    @Optional() @InjectQueue(AI_QUEUE) private readonly aiQueue: Queue | null,
    @Optional() @InjectQueue(SCHEDULED_REPORTS_QUEUE) private readonly reportsQueue: Queue | null,
  ) {}

  private async queueStats(queue: Queue, name: string) {
    const counts = await queue.getJobCounts(
      'active',
      'waiting',
      'completed',
      'failed',
      'delayed',
    );
    const jobs = await queue.getJobs(['active', 'waiting', 'failed'], 0, 20, true);
    return {
      name,
      health: counts.failed > 5 ? 'degraded' : 'healthy',
      counts,
      jobs: await Promise.all(
        jobs.map(async (job) => ({
          id: job.id,
          name: job.name,
          state: await job.getState(),
          attemptsMade: job.attemptsMade,
          durationMs: job.finishedOn && job.processedOn ? job.finishedOn - job.processedOn : null,
          timestamp: job.timestamp,
          failedReason: job.failedReason,
        })),
      ),
    };
  }

  async getDashboard() {
    if (!this.syncQueue || !this.aiQueue || !this.reportsQueue) {
      return {
        redisEnabled: false,
        queues: [],
        message: 'Redis devre dışı — arka plan iş kuyruğu kullanılmıyor.',
      };
    }

    const [sync, ai, reports] = await Promise.all([
      this.queueStats(this.syncQueue, SYNC_QUEUE),
      this.queueStats(this.aiQueue, AI_QUEUE),
      this.queueStats(this.reportsQueue, SCHEDULED_REPORTS_QUEUE),
    ]);
    return { redisEnabled: true, queues: [sync, ai, reports] };
  }

  async retryJob(queueName: string, jobId: string) {
    const queue = this.getQueue(queueName);
    const job = await queue.getJob(jobId);
    if (!job) throw new Error('Job not found');
    await job.retry();
    return { retried: true, jobId };
  }

  async cancelJob(queueName: string, jobId: string) {
    const queue = this.getQueue(queueName);
    const job = await queue.getJob(jobId);
    if (!job) throw new Error('Job not found');
    await job.remove();
    return { cancelled: true, jobId };
  }

  private getQueue(name: string): Queue {
    if (name === SYNC_QUEUE) {
      if (!this.syncQueue) throw new Error('Redis devre dışı');
      return this.syncQueue;
    }
    if (name === AI_QUEUE) {
      if (!this.aiQueue) throw new Error('Redis devre dışı');
      return this.aiQueue;
    }
    if (name === SCHEDULED_REPORTS_QUEUE) {
      if (!this.reportsQueue) throw new Error('Redis devre dışı');
      return this.reportsQueue;
    }
    throw new Error('Unknown queue');
  }
}
