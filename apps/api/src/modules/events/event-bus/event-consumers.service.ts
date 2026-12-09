import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { EventBusService } from './event-bus.service';
import { FeatureStoreService } from '@/modules/identity/services/feature-store.service';

/**
 * Example real Event Bus consumer, wired through the Outbox -> Dispatcher ->
 * Event Bus pipeline instead of being called synchronously from the producer.
 * Demonstrates the loose coupling requested for Warehouse/AI/Notification
 * adapters: this module never imports PaymentsService/QuotesService directly.
 */
@Injectable()
export class EventConsumersService implements OnModuleInit {
  private readonly logger = new Logger(EventConsumersService.name);

  constructor(
    private readonly eventBus: EventBusService,
    private readonly featureStore: FeatureStoreService,
  ) {}

  onModuleInit() {
    for (const eventType of ['PaymentReceived', 'QuoteCreated', 'QuoteUpdated', 'TouchpointCreated']) {
      this.eventBus.subscribe(eventType, async (envelope) => {
        const personId = (envelope.payload as { personId?: string }).personId;
        if (!personId) return;
        await this.featureStore.refreshPerson(envelope.metadata.organizationId, personId);
      });
    }
    this.logger.log('Event Bus consumers registered (feature store refresh)');
  }
}
