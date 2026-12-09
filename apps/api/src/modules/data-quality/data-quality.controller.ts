import { Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { DataQualityService } from './data-quality.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';
import { PermissionsGuard } from '@/infrastructure/rbac/permissions.guard';
import { RequirePermission } from '@/infrastructure/rbac/permissions';

@Controller('data-quality')
export class DataQualityController {
  constructor(private readonly dataQualityService: DataQualityService) {}

  @Get(':organizationId')
  getLatest(@Param('organizationId') organizationId: string, @CurrentUser() user: RequestUser) {
    return this.dataQualityService.getLatest(organizationId, user.id);
  }

  @Post(':organizationId/run')
  runCheck(@Param('organizationId') organizationId: string, @CurrentUser() user: RequestUser) {
    return this.dataQualityService.runReport(organizationId, user.id);
  }

  @Post(':organizationId/remediate')
  @UseGuards(PermissionsGuard)
  @RequirePermission('ops:write')
  remediate(@Param('organizationId') organizationId: string, @CurrentUser() user: RequestUser) {
    return this.dataQualityService.runRemediation(organizationId, user.id);
  }

  @Get(':organizationId/remediations')
  @UseGuards(PermissionsGuard)
  @RequirePermission('ops:read')
  getRemediationHistory(@Param('organizationId') organizationId: string, @CurrentUser() user: RequestUser) {
    return this.dataQualityService.getRemediationHistory(organizationId, user.id);
  }
}
