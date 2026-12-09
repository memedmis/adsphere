import { Controller, Get, Post, Param, Query } from '@nestjs/common';
import { AiService } from './ai.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('analyze/:organizationId')
  analyze(
    @Param('organizationId') organizationId: string,
    @Query('connectedAccountId') connectedAccountId: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.aiService.analyzeOrganization(organizationId, user.id, connectedAccountId);
  }

  @Post('revenue-analyze/:organizationId')
  analyzeRevenue(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.aiService.analyzeRevenueJourney(organizationId, user.id);
  }

  @Post('analyst/:organizationId')
  analyzeWithRole(
    @Param('organizationId') organizationId: string,
    @Query('role') role: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.aiService.analyzeWithRole(
      organizationId,
      user.id,
      this.aiService.parseAnalystRole(role),
    );
  }

  @Get('insights/:organizationId')
  listInsights(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.aiService.listInsights(organizationId, user.id);
  }
}
