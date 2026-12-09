import { Module } from '@nestjs/common';
import { GoogleAdsController } from './google-ads.controller';
import { GoogleAdsService } from './google-ads.service';
import { GoogleAdsApiService } from './services/google-ads-api.service';
import { GoogleAdsCampaignRepository } from './repositories/google-ads-campaign.repository';
import { OrganizationsModule } from '../organizations/organizations.module';
import { ConnectedAccountModule } from '../integrations/connected-account.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [OrganizationsModule, ConnectedAccountModule, AuthModule],
  controllers: [GoogleAdsController],
  providers: [GoogleAdsService, GoogleAdsApiService, GoogleAdsCampaignRepository],
  exports: [GoogleAdsService],
})
export class GoogleAdsModule {}
