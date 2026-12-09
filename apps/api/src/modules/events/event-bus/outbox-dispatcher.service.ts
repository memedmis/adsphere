import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { EventBusService } from './event-bus.service';
import { EventUpcasterService } from './event-upcaster';
import { EventEnvelope } from './event-envelope';
import { backoffDelayMs } from '@/common/resilience/retry-policy.util';

const BATCH_SIZE = 50;
const MAX_ATTEMPTS = 8;

/**
 * Polls the transactional Outbox and publishes each pending event on the
 * in-process Event Bus, upcasting older payload shapes to the current schema
 * version first. This is what turns the outbox write (already transactional
 * with Quote/Payment/DomainEvent) into an actual, loosely-coupled Event Bus.
 */
@Injectable()
export class OutboxDispatcherService {
  private readonly logger = new Logger(OutboxDispatcherService.name);
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventBus: EventBusService,
    private readonly upcaster: EventUpcasterService,
  ) {}

  @Cron(CronExpression.EVERY_10_SECONDS)
  async dispatchPending() {
    if (this.running) return;
    this.running = true;
    try {
      await this.dispatchBatch();
    } catch (error) {
      this.logger.error('Outbox dispatch batch failed', error instanceof Error ? error.message : error);
    } finally {
      this.running = false;
    }
  }

  async dispatchBatch(): Promise<{ dispatched: number; failed: number }> {
    const pending = await this.prisma.outboxEvent.findMany({
      where: { processedAt: null, availableAt: { lte: new Date() }, attempts: { lt: MAX_ATTEMPTS } },
      orderBy: { availableAt: 'asc' },
      take: BATCH_SIZE,
      include: { domainEvent: true },
    });

    let dispatched = 0;
    let failed = 0;

    for (const outboxEvent of pending) {
      const domainEvent = outboxEvent.domainEvent;
      try {
        const { payload, schemaVersion } = this.upcaster.upcast(
          domainEvent.eventType,
          domainEvent.schemaVersion,
          domainEvent.payload as Record<string, unknown>,
        );

        const envelope: EventEnvelope = {
          eventType: domainEvent.eventType,
          schemaVersion,
          occurredAt: domainEvent.occurredAt.toISOString(),
          aggregateId: domainEvent.aggregateId,
          aggregateType: domainEvent.aggregateType,
          payload,
          metadata: {
            organizationId: domainEvent.organizationId,
            correlationId: domainEvent.correlationId ?? undefined,
            causationId: domainEvent.causationId ?? undefined,
            domainEventId: domainEvent.id,
            outboxEventId: outboxEvent.id,
          },
        };

        await this.eventBus.publish(envelope);

        await this.prisma.outboxEvent.update({
          where: { id: outboxEvent.id },
          data: { processedAt: new Date() },
        });
        dispatched += 1;
      } catch (error) {
        failed += 1;
        const attempts = outboxEvent.attempts + 1;
        const message = error instanceof Error ? error.message : 'Unknown dispatch error';
        await this.prisma.outboxEvent.update({
          where: { id: outboxEvent.id },
          data: {
            attempts,
            lastError: message,
            availableAt: new Date(Date.now() + backoffDelayMs(attempts)),
          },
        });
        this.logger.error(`Outbox event ${outboxEvent.id} dispatch failed (attempt ${attempts}): ${message}`);
      }
    }

    return { dispatched, failed };
  }
}
