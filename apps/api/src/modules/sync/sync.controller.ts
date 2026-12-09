import { Controller, Param, Post } from '@nestjs/common';
import { IntegrationProvider } from '@prisma/client';
import { SyncOrchestratorService } from './sync-orchestrator.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';

@Controller('sync')
export class SyncController {
  constructor(private readonly syncOrchestrator: SyncOrchestratorService) {}

  @Post('account/:connectedAccountId')
  queueAccountSync(
    @Param('connectedAccountId') connectedAccountId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.syncOrchestrator.queueAccountSync(connectedAccountId, user.id);
  }

  @Post('organization/:organizationId/:provider')
  syncOrganization(
    @Param('organizationId') organizationId: string,
    @Param('provider') provider: IntegrationProvider,
    @CurrentUser() user: RequestUser,
  ) {
    return this.syncOrchestrator.syncOrganization(organizationId, provider, user.id);
  }

  @Post('organization/:organizationId')
  syncAllOrganizationSources(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.syncOrchestrator.syncAllOrganizationSources(organizationId, user.id);
  }

  @Post('all')
  syncAll(@CurrentUser() user: RequestUser) {
    void user;
    return this.syncOrchestrator.syncAllActiveAccounts();
  }
}
