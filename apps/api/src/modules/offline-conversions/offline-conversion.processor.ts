import { Processor, WorkerHost, OnWorkerEvent, InjectQueue } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job, Queue } from 'bullmq';
import { OFFLINE_CONVERSION_JOB, OFFLINE_CONVERSION_QUEUE, OfflineConversionJobData } from './offline-conversions.constants';
import { OfflineConversionDeliveryService } from './offline-conversion-delivery.service';
import { backoffDelayMs } from '@/common/resilience/retry-policy.util';

@Processor(OFFLINE_CONVERSION_QUEUE)
export class OfflineConversionProcessor extends WorkerHost {
  private readonly logger = new Logger(OfflineConversionProcessor.name);

  constructor(
    private readonly delivery: OfflineConversionDeliveryService,
    @InjectQueue(OFFLINE_CONVERSION_QUEUE) private readonly queue: Queue,
  ) {
    super();
  }

  async process(job: Job<OfflineConversionJobData>): Promise<unknown> {
    const { organizationId, conversionId } = job.data;
    const outcome = await this.delivery.attemptDelivery(organizationId, conversionId);

    // RETRYING outcomes are re-enqueued with the exact backoff delay computed by the
    // retry policy, instead of relying on BullMQ's built-in exponential backoff, so the
    // 1/2/4/8/16/32-minute schedule and the DLQ boundary stay centralized in one place.
    if (outcome?.status === 'RETRYING') {
      const delayMs = backoffDelayMs(outcome.attempt);
      await this.queue.add(
        OFFLINE_CONVERSION_JOB.DELIVER,
        job.data,
        { jobId: `${conversionId}:attempt:${outcome.attempt + 1}`, delay: delayMs },
      );
    }

    return outcome;
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job, error: Error) {
    this.logger.error(`Offline conversion job ${job.id} failed: ${error.message}`, error.stack);
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job) {
    this.logger.log(`Offline conversion job ${job.id} completed`);
  }
}
