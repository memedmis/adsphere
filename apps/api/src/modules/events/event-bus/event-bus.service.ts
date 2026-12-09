import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter } from 'node:events';
import { EventEnvelope } from './event-envelope';

export type EventHandler = (envelope: EventEnvelope) => Promise<void> | void;

/**
 * Minimal in-process Event Bus (no new infra dependency). Consumers (Warehouse
 * projections, Feature Store, AI context, notifications, future GA4/Meta/TikTok
 * adapters) subscribe by eventType and never touch the Outbox table directly —
 * this keeps every consumer loosely coupled to the producer.
 */
@Injectable()
export class EventBusService {
  private readonly logger = new Logger(EventBusService.name);
  private readonly emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(50);
  }

  subscribe(eventType: string, handler: EventHandler) {
    this.emitter.on(eventType, (envelope: EventEnvelope) => {
      Promise.resolve(handler(envelope)).catch((error) => {
        this.logger.error(
          `Event handler for ${eventType} failed (domainEventId=${envelope.metadata.domainEventId}): ${
            error instanceof Error ? error.message : error
          }`,
        );
      });
    });
  }

  /** Publishes to all subscribers; each handler failure is isolated (logged, not thrown) so one
   * broken consumer never blocks delivery to the others or fails the outbox dispatch loop. */
  async publish(envelope: EventEnvelope): Promise<void> {
    this.emitter.emit(envelope.eventType, envelope);
    this.emitter.emit('*', envelope);
  }

  subscribeToAll(handler: EventHandler) {
    this.subscribe('*', handler);
  }
}
