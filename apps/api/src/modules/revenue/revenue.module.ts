import { Module } from '@nestjs/common';
import { RevenueController } from './revenue.controller';
import { RevenueService } from './revenue.service';
import { AttributionService } from './services/attribution.service';
import { AttributionTimelineService } from './services/attribution-timeline.service';
import { IntelligenceContextService } from './services/intelligence-context.service';
import { CommonModule } from '../common/common.module';
import { IdentityModule } from '../identity/identity.module';
import { EventsModule } from '../events/events.module';
import { DataQualityModule } from '../data-quality/data-quality.module';
import { DemoDataModule } from '@/infrastructure/demo/demo-data.module';

@Module({
  imports: [CommonModule, IdentityModule, EventsModule, DataQualityModule, DemoDataModule],
  controllers: [RevenueController],
  providers: [RevenueService, AttributionService, AttributionTimelineService, IntelligenceContextService],
  exports: [RevenueService, AttributionService, AttributionTimelineService, IntelligenceContextService],
})
export class RevenueModule {}
