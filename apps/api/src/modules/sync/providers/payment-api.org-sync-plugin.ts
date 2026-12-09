import { Injectable } from '@nestjs/common';
import { IntegrationProvider } from '@prisma/client';
import { PaymentsService } from '@/modules/payments/payments.service';
import { PaymentApiService } from '@/modules/payments/services/payment-api.service';
import { OrganizationSyncContext, OrganizationSyncPlugin, SyncResult } from './sync-provider.interface';

@Injectable()
export class PaymentApiOrgSyncPlugin implements OrganizationSyncPlugin {
  readonly source = IntegrationProvider.PAYMENT_API;

  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly paymentApiService: PaymentApiService,
  ) {}

  async isEnabled(organizationId: string): Promise<boolean> {
    void organizationId;
    return this.paymentApiService.getSetupInfo().configured;
  }

  async syncOrganization(ctx: OrganizationSyncContext): Promise<SyncResult> {
    const result = await this.paymentsService.syncFromApiScheduled(ctx.organizationId);
    return {
      recordsProcessed: result.processed,
      metadata: result as Record<string, unknown>,
      checkpoint: new Date().toISOString(),
    };
  }
}
