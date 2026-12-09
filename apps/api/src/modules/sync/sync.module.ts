import { Module, forwardRef } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { SyncController } from './sync.controller';
import { SyncOrchestratorService } from './sync-orchestrator.service';
import { SyncProcessor } from './sync.processor';
import { SyncSchedulerService } from './sync-scheduler.service';
import { IntegrationCronService } from './integration-cron.service';
import { SyncCheckpointModule } from './sync-checkpoint.module';
import { SYNC_QUEUE } from './sync.constants';
import { GoogleAdsModule } from '../google-ads/google-ads.module';
import { Ga4Module } from '../ga4/ga4.module';
import { SearchConsoleModule } from '../search-console/search-console.module';
import { MetaAdsModule } from '../meta-ads/meta-ads.module';
import { ClarityModule } from '../clarity/clarity.module';
import { MetricaModule } from '../metrica/metrica.module';
import { AlertsModule } from '../alerts/alerts.module';
import { QuotesModule } from '../quotes/quotes.module';
import { PaymentsModule } from '../payments/payments.module';
import { EmailIngestionModule } from '../email-ingestion/email-ingestion.module';
import { isRedisEnabled } from '@/infrastructure/redis/redis.config';
import { SyncProviderRegistry } from './providers/sync-provider.registry';
import { OrganizationSyncRegistry } from './providers/organization-sync.registry';
import { OrganizationSyncRunnerService } from './providers/organization-sync-runner.service';
import { GoogleAdsSyncPlugin } from './providers/google-ads.sync-plugin';
import { Ga4SyncPlugin } from './providers/ga4.sync-plugin';
import { SearchConsoleSyncPlugin } from './providers/search-console.sync-plugin';
import { MetaAdsSyncPlugin } from './providers/meta-ads.sync-plugin';
import { ClaritySyncPlugin } from './providers/clarity.sync-plugin';
import { MetricaSyncPlugin } from './providers/metrica.sync-plugin';
import { QuoteSystemOrgSyncPlugin } from './providers/quote-system.org-sync-plugin';
import { PaymentApiOrgSyncPlugin } from './providers/payment-api.org-sync-plugin';
import { EmailInboxOrgSyncPlugin } from './providers/email-inbox.org-sync-plugin';

const queueImports = isRedisEnabled() ? [BullModule.registerQueue({ name: SYNC_QUEUE })] : [];
const workerProviders = isRedisEnabled() ? [SyncProcessor, SyncSchedulerService] : [];

const accountSyncPlugins = [
  GoogleAdsSyncPlugin,
  Ga4SyncPlugin,
  SearchConsoleSyncPlugin,
  MetaAdsSyncPlugin,
  ClaritySyncPlugin,
  MetricaSyncPlugin,
];

const organizationSyncPlugins = [
  QuoteSystemOrgSyncPlugin,
  PaymentApiOrgSyncPlugin,
  EmailInboxOrgSyncPlugin,
];

const accountSyncPluginProviders = accountSyncPlugins;
const organizationSyncPluginProviders = organizationSyncPlugins;

@Module({
  imports: [
    ...queueImports,
    SyncCheckpointModule,
    forwardRef(() => GoogleAdsModule),
    Ga4Module,
    SearchConsoleModule,
    MetaAdsModule,
    ClarityModule,
    MetricaModule,
    AlertsModule,
    QuotesModule,
    PaymentsModule,
    EmailIngestionModule,
  ],
  controllers: [SyncController],
  providers: [
    SyncOrchestratorService,
    ...accountSyncPluginProviders,
    ...organizationSyncPluginProviders,
    {
      provide: SyncProviderRegistry,
      useFactory: (...plugins: InstanceType<(typeof accountSyncPlugins)[number]>[]) =>
        new SyncProviderRegistry(plugins),
      inject: accountSyncPlugins,
    },
    {
      provide: OrganizationSyncRegistry,
      useFactory: (...plugins: InstanceType<(typeof organizationSyncPlugins)[number]>[]) =>
        new OrganizationSyncRegistry(plugins),
      inject: organizationSyncPlugins,
    },
    OrganizationSyncRunnerService,
    IntegrationCronService,
    ...workerProviders,
  ],
  exports: [SyncOrchestratorService, SyncProviderRegistry, OrganizationSyncRegistry],
})
export class SyncModule {}
