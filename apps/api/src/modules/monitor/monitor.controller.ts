import { Controller, Get, Post, Patch, Delete, Param, Body, StreamableFile, Headers, UnauthorizedException } from '@nestjs/common';
import { MonitorService } from './monitor.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';
import { Public } from '@/common/decorators/auth.decorator';
import { CreateMonitorSiteDto, LinkAccountsDto } from './dto/create-monitor-site.dto';
import { UpdateMonitorTelegramDto } from './dto/update-monitor-telegram.dto';

@Controller('monitor')
export class MonitorController {
  constructor(private readonly monitorService: MonitorService) {}

  @Public()
  @Post('worker/finalize-playwright')
  async workerFinalizePlaywright(
    @Body() body: { healthCheckId: string },
    @Headers('x-monitor-worker-key') workerKey: string | undefined,
  ) {
    const expected = process.env.MONITOR_WORKER_SECRET;
    if (!expected || workerKey !== expected) {
      throw new UnauthorizedException('Geçersiz worker anahtarı');
    }
    return this.monitorService.finalizePlaywrightCheck(body.healthCheckId);
  }

  @Get(':organizationId/dashboard')
  getDashboard(@Param('organizationId') organizationId: string, @CurrentUser() user: RequestUser) {
    return this.monitorService.getDashboard(organizationId, user.id);
  }

  @Get(':organizationId/sites')
  listSites(@Param('organizationId') organizationId: string, @CurrentUser() user: RequestUser) {
    return this.monitorService.listSites(organizationId, user.id);
  }

  @Post(':organizationId/sites')
  createSite(
    @Param('organizationId') organizationId: string,
    @Body() dto: CreateMonitorSiteDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.createSite(organizationId, user.id, dto.url, dto.name);
  }

  @Get(':organizationId/sites/:siteId')
  getSite(
    @Param('organizationId') organizationId: string,
    @Param('siteId') siteId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.getSite(organizationId, siteId, user.id);
  }

  @Patch(':organizationId/sites/:siteId/accounts')
  linkAccounts(
    @Param('organizationId') organizationId: string,
    @Param('siteId') siteId: string,
    @Body() dto: LinkAccountsDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.linkAccounts(
      organizationId,
      siteId,
      user.id,
      dto.connectedAccountId,
      dto.ga4AccountId,
    );
  }

  @Post(':organizationId/sites/:siteId/start')
  startMonitoring(
    @Param('organizationId') organizationId: string,
    @Param('siteId') siteId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.startMonitoring(organizationId, siteId, user.id);
  }

  @Post(':organizationId/check-all')
  triggerCheckAll(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.triggerCheckAll(organizationId, user.id);
  }

  @Post(':organizationId/sites/:siteId/check')
  triggerCheck(
    @Param('organizationId') organizationId: string,
    @Param('siteId') siteId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.triggerCheck(organizationId, siteId, user.id);
  }

  @Post(':organizationId/sites/:siteId/discover')
  discover(
    @Param('organizationId') organizationId: string,
    @Param('siteId') siteId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.discover(organizationId, siteId, user.id);
  }

  @Delete(':organizationId/sites/:siteId')
  deleteSite(
    @Param('organizationId') organizationId: string,
    @Param('siteId') siteId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.deleteSite(organizationId, siteId, user.id);
  }

  @Get(':organizationId/checks')
  listChecks(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.listChecks(organizationId, user.id);
  }

  @Get(':organizationId/audit')
  listAudit(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.listAuditResults(organizationId, user.id);
  }

  @Get(':organizationId/alerts')
  listAlerts(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.listAlerts(organizationId, user.id);
  }

  @Get(':organizationId/reports')
  listReports(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.listScanReports(organizationId, user.id);
  }

  @Get(':organizationId/sites/:siteId/reports')
  listSiteReports(
    @Param('organizationId') organizationId: string,
    @Param('siteId') siteId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.listScanReports(organizationId, user.id, siteId);
  }

  @Patch(':organizationId/alerts/:alertId/resolve')
  resolveAlert(
    @Param('organizationId') organizationId: string,
    @Param('alertId') alertId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.resolveAlert(organizationId, alertId, user.id);
  }

  @Get(':organizationId/landing-pages')
  listLandingSummary(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.listLandingSummary(organizationId, user.id);
  }

  @Get(':organizationId/tags')
  listTags(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.listTags(organizationId, user.id);
  }

  @Get(':organizationId/conversions')
  listConversions(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.listConversions(organizationId, user.id);
  }

  @Get(':organizationId/charts/:period')
  getCharts(
    @Param('organizationId') organizationId: string,
    @Param('period') period: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.getCharts(organizationId, user.id, period);
  }

  @Get(':organizationId/ads-accounts')
  listAdsAccounts(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.listAdsAccounts(organizationId, user.id);
  }

  @Get(':organizationId/ga4-accounts')
  listGa4Accounts(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.listGa4Accounts(organizationId, user.id);
  }

  @Post(':organizationId/notifications/test')
  testNotification(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.testNotification(organizationId, user.id);
  }

  @Get(':organizationId/telegram')
  getTelegramConfig(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.getTelegramConfig(organizationId, user.id);
  }

  @Patch(':organizationId/telegram')
  updateTelegramConfig(
    @Param('organizationId') organizationId: string,
    @Body() dto: UpdateMonitorTelegramDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.updateTelegramConfig(organizationId, user.id, dto);
  }

  @Post(':organizationId/telegram/test')
  testTelegram(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.testTelegram(organizationId, user.id);
  }

  @Get(':organizationId/tags/comparison')
  tagComparison(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monitorService.getTagComparison(organizationId, user.id);
  }

  @Get(':organizationId/checks/:checkId/screenshot')
  getScreenshot(
    @Param('organizationId') organizationId: string,
    @Param('checkId') checkId: string,
    @CurrentUser() user: RequestUser,
  ): Promise<StreamableFile> {
    return this.monitorService.getScreenshot(organizationId, user.id, checkId);
  }
}
