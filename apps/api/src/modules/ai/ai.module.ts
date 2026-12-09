import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { AiProcessor } from './ai.processor';
import { AiSchedulerService } from './ai-scheduler.service';
import { AI_QUEUE } from './ai.constants';
import { CommonModule } from '../common/common.module';
import { RevenueModule } from '../revenue/revenue.module';
import { isRedisEnabled } from '@/infrastructure/redis/redis.config';

const queueImports = isRedisEnabled() ? [BullModule.registerQueue({ name: AI_QUEUE })] : [];
const workerProviders = isRedisEnabled() ? [AiProcessor, AiSchedulerService] : [];

@Module({
  imports: [CommonModule, RevenueModule, ...queueImports],
  controllers: [AiController],
  providers: [AiService, ...workerProviders],
  exports: [AiService],
})
export class AiModule {}
