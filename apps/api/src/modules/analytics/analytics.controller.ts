import { Controller, Get, Param, Query, StreamableFile } from '@nestjs/common';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';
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
import { AnalyticsFilters } from './services/analytics-base.service';
import { DemoDataService } from '@/infrastructure/demo/demo-data.service';
import { EnterpriseAttributionService } from './services/enterprise-attribution.service';
import { EnterpriseDrilldownService } from './services/enterprise-drilldown.service';

@Controller('analytics')
export class AnalyticsController {
  constructor(
    private readonly landingPagesService: LandingPagesService,
    private readonly funnelService: FunnelService,
    private readonly keywordsExplorerService: KeywordsExplorerService,
    private readonly utmExplorerService: UtmExplorerService,
    private readonly deviceAnalyticsService: DeviceAnalyticsService,
    private readonly countryAnalyticsService: CountryAnalyticsService,
    private readonly hourlyAnalyticsService: HourlyAnalyticsService,
    private readonly roasService: RoasService,
    private readonly budgetForecastService: BudgetForecastService,
    private readonly performanceScoreService: PerformanceScoreService,
    private readonly demoData: DemoDataService,
    private readonly enterpriseAttributionService: EnterpriseAttributionService,
    private readonly drilldownService: EnterpriseDrilldownService,
  ) {}

  private parseFilters(query: Record<string, string | undefined>): AnalyticsFilters {
    return {
      startDate: query.startDate,
      endDate: query.endDate,
      country: query.country,
      campaign: query.campaign,
      device: query.device,
      connectedAccountId: query.connectedAccountId,
      search: query.search,
      sortBy: query.sortBy,
      sortDir: query.sortDir as 'asc' | 'desc' | undefined,
    };
  }

  @Get('landing-pages/:organizationId')
  getLandingPages(
    @Param('organizationId') organizationId: string,
    @Query() query: Record<string, string | undefined>,
    @CurrentUser() user: RequestUser,
  ) {
    if (this.demoData.isEnabled()) return this.demoData.getLandingPages();
    return this.landingPagesService.getLandingPages(organizationId, user.id, this.parseFilters(query));
  }

  @Get('funnel/:organizationId')
  getFunnel(
    @Param('organizationId') organizationId: string,
    @Query() query: Record<string, string | undefined>,
    @CurrentUser() user: RequestUser,
  ) {
    if (this.demoData.isEnabled()) return this.demoData.getFunnel();
    return this.funnelService.getFunnel(organizationId, user.id, this.parseFilters(query));
  }

  @Get('keywords/:organizationId')
  getKeywords(
    @Param('organizationId') organizationId: string,
    @Query() query: Record<string, string | undefined>,
    @CurrentUser() user: RequestUser,
  ) {
    if (this.demoData.isEnabled()) return this.demoData.getKeywords();
    return this.keywordsExplorerService.getKeywords(organizationId, user.id, this.parseFilters(query));
  }

  @Get('keywords/:organizationId/export')
  async exportKeywords(
    @Param('organizationId') organizationId: string,
    @Query('format') format: 'csv' | 'excel' = 'csv',
    @Query() query: Record<string, string | undefined>,
    @CurrentUser() user: RequestUser,
  ) {
    return this.keywordsExplorerService.exportKeywords(
      organizationId,
      user.id,
      format,
      this.parseFilters(query),
    );
  }

  @Get('utm/:organizationId')
  getUtm(
    @Param('organizationId') organizationId: string,
    @Query() query: Record<string, string | undefined>,
    @CurrentUser() user: RequestUser,
  ) {
    if (this.demoData.isEnabled()) return this.demoData.getUtmMetrics();
    return this.utmExplorerService.getUtmMetrics(organizationId, user.id, this.parseFilters(query));
  }

  @Get('device/:organizationId')
  getDevice(
    @Param('organizationId') organizationId: string,
    @Query() query: Record<string, string | undefined>,
    @CurrentUser() user: RequestUser,
  ) {
    if (this.demoData.isEnabled()) return this.demoData.getDeviceMetrics();
    return this.deviceAnalyticsService.getDeviceMetrics(organizationId, user.id, this.parseFilters(query));
  }

  @Get('country/:organizationId')
  getCountry(
    @Param('organizationId') organizationId: string,
    @Query() query: Record<string, string | undefined>,
    @CurrentUser() user: RequestUser,
  ) {
    if (this.demoData.isEnabled()) return this.demoData.getCountryMetrics();
    return this.countryAnalyticsService.getCountryMetrics(organizationId, user.id, this.parseFilters(query));
  }

  @Get('hourly/:organizationId')
  getHourly(
    @Param('organizationId') organizationId: string,
    @Query() query: Record<string, string | undefined>,
    @CurrentUser() user: RequestUser,
  ) {
    if (this.demoData.isEnabled()) return this.demoData.getHourlyMetrics();
    return this.hourlyAnalyticsService.getHourlyMetrics(organizationId, user.id, this.parseFilters(query));
  }

  @Get('roas/:organizationId')
  getRoas(
    @Param('organizationId') organizationId: string,
    @Query() query: Record<string, string | undefined>,
    @CurrentUser() user: RequestUser,
  ) {
    if (this.demoData.isEnabled()) return this.demoData.getRoasPanel();
    return this.roasService.getRoasPanel(organizationId, user.id, this.parseFilters(query));
  }

  @Get('budget-forecast/:organizationId')
  getBudgetForecast(
    @Param('organizationId') organizationId: string,
    @Query() query: Record<string, string | undefined>,
    @CurrentUser() user: RequestUser,
  ) {
    if (this.demoData.isEnabled()) return this.demoData.getBudgetForecast();
    return this.budgetForecastService.getForecast(organizationId, user.id, this.parseFilters(query));
  }

  @Get('performance-score/:organizationId')
  getPerformanceScore(
    @Param('organizationId') organizationId: string,
    @Query() query: Record<string, string | undefined>,
    @CurrentUser() user: RequestUser,
  ) {
    if (this.demoData.isEnabled()) return this.demoData.getPerformanceScore();
    return this.performanceScoreService.getPerformanceScore(
      organizationId,
      user.id,
      this.parseFilters(query),
    );
  }

  @Get('enterprise/overview/:organizationId')
  getEnterpriseOverview(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.enterpriseAttributionService.overview(organizationId, user.id);
  }

  // Enterprise Drill-Down: Campaign -> Keyword -> Person -> full record detail.
  @Get('drilldown/:organizationId/campaigns')
  getDrilldownCampaigns(@Param('organizationId') organizationId: string, @CurrentUser() user: RequestUser) {
    return this.drilldownService.campaigns(organizationId, user.id);
  }

  @Get('drilldown/:organizationId/campaigns/:campaign/keywords')
  getDrilldownKeywords(
    @Param('organizationId') organizationId: string,
    @Param('campaign') campaign: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.drilldownService.keywords(organizationId, user.id, decodeURIComponent(campaign));
  }

  @Get('drilldown/:organizationId/campaigns/:campaign/keywords/:keyword/persons')
  getDrilldownPersons(
    @Param('organizationId') organizationId: string,
    @Param('campaign') campaign: string,
    @Param('keyword') keyword: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.drilldownService.persons(
      organizationId,
      user.id,
      decodeURIComponent(campaign),
      decodeURIComponent(keyword),
    );
  }

  @Get('drilldown/:organizationId/persons/:personId')
  getDrilldownPersonDetail(
    @Param('organizationId') organizationId: string,
    @Param('personId') personId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.drilldownService.personDetail(organizationId, user.id, personId);
  }
}
