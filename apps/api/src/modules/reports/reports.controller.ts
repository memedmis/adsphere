import { Controller, Get, Param, Query, StreamableFile } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { MonthEndSummaryService } from './month-end-summary.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';

@Controller('reports')
export class ReportsController {
  constructor(
    private readonly reportsService: ReportsService,
    private readonly monthEndSummaryService: MonthEndSummaryService,
  ) {}

  @Get('campaigns/:connectedAccountId')
  async exportCampaigns(
    @Param('connectedAccountId') connectedAccountId: string,
    @Query('format') format: 'json' | 'csv' | 'excel' | 'pdf' = 'json',
    @Query('status') status: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    const result = await this.reportsService.exportCampaigns(
      connectedAccountId,
      user.id,
      format,
      status,
    );
    if (result instanceof StreamableFile) return result;
    return result;
  }

  @Get('summary/:organizationId')
  exportSummary(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reportsService.exportUnifiedSummary(organizationId, user.id);
  }

  @Get('month-end/:organizationId')
  getMonthEndSummary(
    @Param('organizationId') organizationId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.monthEndSummaryService.getSummary(organizationId, user.id, startDate, endDate);
  }
}
