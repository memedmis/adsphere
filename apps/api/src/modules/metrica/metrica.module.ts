import { Module } from '@nestjs/common';
import { MetricaController } from './metrica.controller';
import { MetricaService } from './metrica.service';
import { MetricaApiService } from './services/metrica-api.service';
import { ConnectedAccountModule } from '../integrations/connected-account.module';
import { CommonModule } from '../common/common.module';
import { AuthModule } from '../auth/auth.module';
import { SyncCheckpointModule } from '../sync/sync-checkpoint.module';

@Module({
  imports: [ConnectedAccountModule, CommonModule, AuthModule, SyncCheckpointModule],
  controllers: [MetricaController],
  providers: [MetricaService, MetricaApiService],
  exports: [MetricaService],
})
export class MetricaModule {}
