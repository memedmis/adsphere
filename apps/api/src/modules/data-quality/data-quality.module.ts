import { Module } from '@nestjs/common';
import { CommonModule } from '../common/common.module';
import { AttributionModule } from '../attribution/attribution.module';
import { OfflineConversionsModule } from '../offline-conversions/offline-conversions.module';
import { DataQualityController } from './data-quality.controller';
import { DataQualityService } from './data-quality.service';
import { DataQualitySchedulerService } from './data-quality.scheduler';

@Module({
  imports: [CommonModule, AttributionModule, OfflineConversionsModule],
  controllers: [DataQualityController],
  providers: [DataQualityService, DataQualitySchedulerService],
  exports: [DataQualityService],
})
export class DataQualityModule {}
