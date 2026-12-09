import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { AttributionSnapshotEntity } from '@prisma/client';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { PermissionsGuard } from '@/infrastructure/rbac/permissions.guard';
import { RequirePermission } from '@/infrastructure/rbac/permissions';
import { AttributionReplayService, ReplayScope } from './attribution-replay.service';

interface ReplayBody {
  dryRun?: boolean;
  entityType?: AttributionSnapshotEntity;
  entityId?: string;
  visitorId?: string;
  campaign?: string;
  from?: string;
  to?: string;
}

@Controller('attribution/replay')
@UseGuards(PermissionsGuard)
export class AttributionReplayController {
  constructor(
    private readonly organizationAccess: OrganizationAccessService,
    private readonly replay: AttributionReplayService,
  ) {}

  @Post(':organizationId/:scope')
  @RequirePermission('ops:write')
  async run(
    @Param('organizationId') organizationId: string,
    @Param('scope') scope: string,
    @Body() body: ReplayBody,
    @CurrentUser() user: RequestUser,
  ) {
    await this.organizationAccess.verifyAccess(organizationId, user.id);
    const normalizedScope = scope.toUpperCase() as ReplayScope;
    return this.replay.replay({
      organizationId,
      scope: normalizedScope,
      dryRun: body.dryRun ?? true,
      triggeredBy: user.id,
      entityType: body.entityType,
      entityId: body.entityId,
      visitorId: body.visitorId,
      campaign: body.campaign,
      from: body.from ? new Date(body.from) : undefined,
      to: body.to ? new Date(body.to) : undefined,
    });
  }

  @Get(':organizationId/runs')
  @RequirePermission('analytics:read')
  async runs(@Param('organizationId') organizationId: string, @CurrentUser() user: RequestUser) {
    await this.organizationAccess.verifyAccess(organizationId, user.id);
    return this.replay.getRuns(organizationId);
  }

  @Get(':organizationId/runs/:runId')
  @RequirePermission('analytics:read')
  async runDetail(
    @Param('organizationId') organizationId: string,
    @Param('runId') runId: string,
    @CurrentUser() user: RequestUser,
  ) {
    await this.organizationAccess.verifyAccess(organizationId, user.id);
    return this.replay.getRun(organizationId, runId);
  }
}
