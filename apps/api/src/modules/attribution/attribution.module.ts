import { Module } from '@nestjs/common';
import { CommonModule } from '@/modules/common/common.module';
import { AttributionController } from './attribution.controller';
import { AttributionReplayController } from './attribution-replay.controller';
import { AttributionConfidenceService } from './attribution-confidence.service';
import { AttributionService } from './attribution.service';
import { AttributionReplayService } from './attribution-replay.service';

@Module({
  imports: [CommonModule],
  controllers: [AttributionController, AttributionReplayController],
  providers: [AttributionConfidenceService, AttributionService, AttributionReplayService],
  exports: [AttributionConfidenceService, AttributionService, AttributionReplayService],
})
export class AttributionModule {}
