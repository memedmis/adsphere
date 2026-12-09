import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { PermissionsGuard } from '@/infrastructure/rbac/permissions.guard';
import { RequirePermission } from '@/infrastructure/rbac/permissions';
import { OfflineConversionsService } from './offline-conversions.service';

@Controller('offline-conversions')
export class OfflineConversionsController {
  constructor(
    private readonly organizationAccess: OrganizationAccessService,
    private readonly conversions: OfflineConversionsService,
  ) {}

  @Post(':organizationId')
  async queue(
    @Param('organizationId') organizationId: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: RequestUser,
  ) {
    await this.organizationAccess.verifyAccess(organizationId, user.id);
    return this.conversions.queue({
      organizationId,
      personId: typeof body.personId === 'string' ? body.personId : undefined,
      quoteId: typeof body.quoteId === 'string' ? body.quoteId : undefined,
      paymentId: typeof body.paymentId === 'string' ? body.paymentId : undefined,
      conversionType: typeof body.conversionType === 'string' ? body.conversionType : 'Sale',
      conversionTime: body.conversionTime ? new Date(String(body.conversionTime)) : new Date(),
      conversionValue: typeof body.conversionValue === 'number' ? body.conversionValue : undefined,
      currency: typeof body.currency === 'string' ? body.currency : undefined,
      gclid: typeof body.gclid === 'string' ? body.gclid : undefined,
      enhancedData: typeof body.enhancedData === 'object' && body.enhancedData ? body.enhancedData as Record<string, unknown> : undefined,
      idempotencyKey: typeof body.idempotencyKey === 'string' ? body.idempotencyKey : crypto.randomUUID(),
    });
  }

  @Post(':organizationId/:id/retry')
  async retry(
    @Param('organizationId') organizationId: string,
    @Param('id') id: string,
    @CurrentUser() user: RequestUser,
  ) {
    await this.organizationAccess.verifyAccess(organizationId, user.id);
    return this.conversions.retry(organizationId, id);
  }

  @Get(':organizationId/health')
  async health(@Param('organizationId') organizationId: string, @CurrentUser() user: RequestUser) {
    await this.organizationAccess.verifyAccess(organizationId, user.id);
    return this.conversions.health(organizationId);
  }

  @Get(':organizationId/dead-letter')
  @UseGuards(PermissionsGuard)
  @RequirePermission('ops:read')
  async deadLetter(@Param('organizationId') organizationId: string, @CurrentUser() user: RequestUser) {
    await this.organizationAccess.verifyAccess(organizationId, user.id);
    return this.conversions.listDeadLetter(organizationId);
  }

  @Post(':organizationId/:id/requeue-dead-letter')
  @UseGuards(PermissionsGuard)
  @RequirePermission('ops:write')
  async requeueDeadLetter(
    @Param('organizationId') organizationId: string,
    @Param('id') id: string,
    @CurrentUser() user: RequestUser,
  ) {
    await this.organizationAccess.verifyAccess(organizationId, user.id);
    return this.conversions.requeueDeadLetter(organizationId, id);
  }
}
