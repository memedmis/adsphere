import { Module } from '@nestjs/common';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsBaseService } from './services/analytics-base.service';
import { LandingPagesService } from './services/landing-pages.service';
import { FunnelService } from './services/funnel.service';
import { KeywordsExplorerService } from './services/keywords-explorer.service';
import { UtmExplorerService } from './services/utm-explorer.service';
import { DeviceAnalyticsService } from './services/device-analytics.service';
import { CountryAnalyticsService } from './services/country-analytics.service';
import { HourlyAnalyticsService } from './services/hourly-analytics.service';
import { RoasService } from './services/roas.service';
import { BudgetForecastService } from './services/budget-forecast.service';
import { PerformanceScoreService } from './services/performance-score.service';
import { EnterpriseAttributionService } from './services/enterprise-attribution.service';
import { EnterpriseDrilldownService } from './services/enterprise-drilldown.service';
import { CommonModule } from '../common/common.module';

@Module({
  imports: [CommonModule],
  controllers: [AnalyticsController],
  providers: [
    AnalyticsBaseService,
    LandingPagesService,
    FunnelService,
    KeywordsExplorerService,
    UtmExplorerService,
    DeviceAnalyticsService,
    CountryAnalyticsService,
    HourlyAnalyticsService,
    RoasService,
    BudgetForecastService,
    PerformanceScoreService,
    EnterpriseAttributionService,
    EnterpriseDrilldownService,
  ],
  exports: [RoasService, BudgetForecastService, PerformanceScoreService],
})
export class AnalyticsModule {}
