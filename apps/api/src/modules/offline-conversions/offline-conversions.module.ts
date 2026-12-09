import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { CommonModule } from '../common/common.module';
import { OfflineConversionsController } from './offline-conversions.controller';
import { OfflineConversionsService } from './offline-conversions.service';
import { OfflineConversionDeliveryService } from './offline-conversion-delivery.service';
import { OfflineConversionProcessor } from './offline-conversion.processor';
import { OfflineConversionsSchedulerService } from './offline-conversions.scheduler';
import { GoogleAdsOfflineConversionProvider } from './providers/google-ads-offline-conversion.provider';
import { OFFLINE_CONVERSION_PROVIDER } from './providers/offline-conversion-provider.interface';
import { OFFLINE_CONVERSION_QUEUE } from './offline-conversions.constants';
import { isRedisEnabled } from '@/infrastructure/redis/redis.config';

const queueImports = isRedisEnabled() ? [BullModule.registerQueue({ name: OFFLINE_CONVERSION_QUEUE })] : [];
const workerProviders = isRedisEnabled() ? [OfflineConversionProcessor] : [];

@Module({
  imports: [...queueImports, CommonModule],
  controllers: [OfflineConversionsController],
  providers: [
    OfflineConversionsService,
    OfflineConversionDeliveryService,
    OfflineConversionsSchedulerService,
    { provide: OFFLINE_CONVERSION_PROVIDER, useClass: GoogleAdsOfflineConversionProvider },
    ...workerProviders,
  ],
  exports: [OfflineConversionsService, OfflineConversionDeliveryService],
})
export class OfflineConversionsModule {}
