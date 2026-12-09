import { Module, forwardRef } from '@nestjs/common';
import { EventsController } from './events.controller';
import { TimelineController } from './timeline.controller';
import { EventsService } from './events.service';
import { TimelineService } from './timeline.service';
import { MarketingEventRepository } from './repositories/marketing-event.repository';
import { TouchpointRepository } from './repositories/touchpoint.repository';
import { TimelineRepository } from './repositories/timeline.repository';
import { EventIngestGuard } from './guards/event-ingest.guard';
import { DomainEventService } from './domain-event.service';
import { IdentityModule } from '../identity/identity.module';
import { CommonModule } from '../common/common.module';
import { EventBusService } from './event-bus/event-bus.service';
import { EventUpcasterService } from './event-bus/event-upcaster';
import { OutboxDispatcherService } from './event-bus/outbox-dispatcher.service';
import { EventConsumersService } from './event-bus/event-consumers.service';

@Module({
  imports: [forwardRef(() => IdentityModule), CommonModule],
  controllers: [EventsController, TimelineController],
  providers: [
    EventsService,
    TimelineService,
    MarketingEventRepository,
    TouchpointRepository,
    TimelineRepository,
    EventIngestGuard,
    DomainEventService,
    EventBusService,
    EventUpcasterService,
    OutboxDispatcherService,
    EventConsumersService,
  ],
  exports: [
    EventsService,
    TouchpointRepository,
    TimelineRepository,
    MarketingEventRepository,
    EventIngestGuard,
    DomainEventService,
    EventBusService,
  ],
})
export class EventsModule {}
