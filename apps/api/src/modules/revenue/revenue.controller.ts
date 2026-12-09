import { Controller, Get, Param, Query } from '@nestjs/common';
import { RevenueService } from './revenue.service';
import { AttributionService } from './services/attribution.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';

@Controller('revenue')
export class RevenueController {
  constructor(
    private readonly revenueService: RevenueService,
    private readonly attributionService: AttributionService,
  ) {}

  @Get('summary/:organizationId')
  getSummary(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
    @Query('days') days?: string,
  ) {
    return this.revenueService.getExecutiveSummary(
      organizationId,
      user.id,
      days ? parseInt(days, 10) : 30,
    );
  }

  @Get('attribution/person/:personId')
  getPersonAttribution(@Param('personId') personId: string, @CurrentUser() user: RequestUser) {
    return this.attributionService.getPersonAttribution(personId, user.id);
  }

  @Get('attribution-samples/:organizationId')
  getAttributionSamples(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
    @Query('limit') limit?: string,
  ) {
    return this.attributionService.getAttributionSamples(
      organizationId,
      user.id,
      limit ? parseInt(limit, 10) : 10,
    );
  }

  @Get('attribution/:organizationId')
  getChannelAttribution(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
    @Query('days') days?: string,
  ) {
    return this.attributionService.getChannelBreakdown(
      organizationId,
      user.id,
      days ? parseInt(days, 10) : 30,
    );
  }
}
