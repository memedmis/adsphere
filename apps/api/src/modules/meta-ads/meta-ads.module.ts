import { Module } from '@nestjs/common';
import { MetaAdsController } from './meta-ads.controller';
import { MetaAdsService } from './meta-ads.service';
import { MetaAdsApiService } from './services/meta-ads-api.service';
import { ConnectedAccountModule } from '../integrations/connected-account.module';
import { CommonModule } from '../common/common.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [ConnectedAccountModule, CommonModule, AuthModule],
  controllers: [MetaAdsController],
  providers: [MetaAdsService, MetaAdsApiService],
  exports: [MetaAdsService],
})
export class MetaAdsModule {}
