import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { RequestContextMiddleware } from './common/middleware/request-context.middleware';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD, APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { BullModule } from '@nestjs/bullmq';
import { PrismaModule } from './infrastructure/database/prisma.module';
import { EncryptionModule } from './infrastructure/encryption/encryption.module';
import { GoogleInfrastructureModule } from './infrastructure/google/google.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { OrganizationsModule } from './modules/organizations/organizations.module';
import { GoogleAdsModule } from './modules/google-ads/google-ads.module';
import { Ga4Module } from './modules/ga4/ga4.module';
import { SearchConsoleModule } from './modules/search-console/search-console.module';
import { MetaAdsModule } from './modules/meta-ads/meta-ads.module';
import { ClarityModule } from './modules/clarity/clarity.module';
import { MetricaModule } from './modules/metrica/metrica.module';
import { IdentityModule } from './modules/identity/identity.module';
import { EventsModule } from './modules/events/events.module';
import { QuotesModule } from './modules/quotes/quotes.module';
import { JourneyModule } from './modules/journey/journey.module';
import { Bitrix24Module } from './modules/bitrix24/bitrix24.module';
import { RevenueModule } from './modules/revenue/revenue.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { CallsModule } from './modules/calls/calls.module';
import { AlertsModule } from './modules/alerts/alerts.module';
import { AiModule } from './modules/ai/ai.module';
import { ReportsModule } from './modules/reports/reports.module';
import { SyncModule } from './modules/sync/sync.module';
import { HealthModule } from './modules/health/health.module';
import { EmailIngestionModule } from './modules/email-ingestion/email-ingestion.module';
import { SearchModule } from './modules/search/search.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { AiChatModule } from './modules/ai-chat/ai-chat.module';
import { HealthScoreModule } from './modules/health-score/health-score.module';
import { DataQualityModule } from './modules/data-quality/data-quality.module';
import { ScheduledReportsModule } from './modules/scheduled-reports/scheduled-reports.module';
import { WhiteLabelModule } from './modules/white-label/white-label.module';
import { WebhooksModule } from './modules/webhooks/webhooks.module';
import { AuditDashboardModule } from './modules/audit-dashboard/audit-dashboard.module';
import { EnterpriseModule } from './modules/enterprise/enterprise.module';
import { EnterpriseCacheModule } from './infrastructure/cache/enterprise-cache.module';
import { RealtimeModule } from './infrastructure/realtime/realtime.module';
import { AppLogModule } from './infrastructure/logging/app-log.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { getRedisConnectionOptions, isRedisEnabled } from './infrastructure/redis/redis.config';
import { DemoDataModule } from './infrastructure/demo/demo-data.module';
import { SmartMatchingModule } from './modules/smart-matching/smart-matching.module';
import { MonitorModule } from './modules/monitor/monitor.module';
import { AttributionModule } from './modules/attribution/attribution.module';
import { OfflineConversionsModule } from './modules/offline-conversions/offline-conversions.module';
import { MetricsModule } from './common/observability/metrics.module';

const redisImports = isRedisEnabled()
  ? [
      BullModule.forRootAsync({
        useFactory: () => ({
          connection: getRedisConnectionOptions(),
        }),
      }),
    ]
  : [];

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([
      { name: 'short', ttl: 1000, limit: 10 },
      { name: 'medium', ttl: 60000, limit: 100 },
      { name: 'long', ttl: 3600000, limit: 1000 },
    ]),
    ...redisImports,
    DemoDataModule,
    PrismaModule,
    EncryptionModule,
    GoogleInfrastructureModule,
    AuthModule,
    UsersModule,
    OrganizationsModule,
    GoogleAdsModule,
    Ga4Module,
    SearchConsoleModule,
    MetaAdsModule,
    ClarityModule,
    MetricaModule,
    IdentityModule,
    EventsModule,
    QuotesModule,
    Bitrix24Module,
    JourneyModule,
    RevenueModule,
    PaymentsModule,
    CallsModule,
    AlertsModule,
    AiModule,
    ReportsModule,
    SyncModule,
    SearchModule,
    AnalyticsModule,
    NotificationsModule,
    AiChatModule,
    HealthScoreModule,
    ScheduledReportsModule,
    WhiteLabelModule,
    WebhooksModule,
    AuditDashboardModule,
    EnterpriseCacheModule,
    RealtimeModule,
    AppLogModule,
    EnterpriseModule,
    HealthModule,
    EmailIngestionModule,
    DataQualityModule,
    SmartMatchingModule,
    MonitorModule,
    AttributionModule,
    OfflineConversionsModule,
    MetricsModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestContextMiddleware).forRoutes('*');
  }
}
