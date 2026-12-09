import { Injectable, Logger } from '@nestjs/common';
import { AttributionSnapshotEntity, MarketingEventType, NotificationType, OfflineConversionStatus } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { NotificationsService } from '@/modules/notifications/notifications.service';
import {
  DataQualityReport,
  DataQualitySummary,
  QualityCheck,
  QualitySeverity,
} from './data-quality.types';
import { DemoDataService } from '@/infrastructure/demo/demo-data.service';
import { AttributionService } from '@/modules/attribution/attribution.service';
import { OfflineConversionsService } from '@/modules/offline-conversions/offline-conversions.service';

const STALE_SYNC_HOURS = 48;

export interface RemediationResult {
  action: string;
  applied: number;
  skipped: number;
  details: string[];
}

@Injectable()
export class DataQualityService {
  private readonly logger = new Logger(DataQualityService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly notificationsService: NotificationsService,
    private readonly demoData: DemoDataService,
    private readonly attributionService: AttributionService,
    private readonly offlineConversionsService: OfflineConversionsService,
  ) {}

  async getLatest(organizationId: string, userId: string): Promise<DataQualityReport | null> {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    if (this.demoData.isEnabled()) {
      return this.demoData.getDataQualityReport(organizationId) as DataQualityReport;
    }
    const insight = await this.prisma.aiInsight.findFirst({
      where: { organizationId, insightType: 'data_quality_report' },
      orderBy: { createdAt: 'desc' },
    });
    if (!insight) return null;
    try {
      return JSON.parse(insight.content) as DataQualityReport;
    } catch {
      return null;
    }
  }

  async runReport(organizationId: string, userId: string, notify = true) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    if (this.demoData.isEnabled()) {
      return this.demoData.getDataQualityReport(organizationId) as DataQualityReport;
    }
    const report = await this.buildReport(organizationId);

    await this.prisma.aiInsight.create({
      data: {
        organizationId,
        title: 'Veri Kalitesi Raporu',
        content: JSON.stringify(report),
        insightType: 'data_quality_report',
      },
    });

    if (notify && report.summary.critical > 0) {
      await this.notificationsService.create(organizationId, {
        type: NotificationType.AI_REPORT_READY,
        title: 'Veri kalitesi uyarısı',
        message: `${report.summary.critical} kritik, ${report.summary.warning} uyarı — skor: ${report.score}/100`,
      });
    }

    return report;
  }

  async buildSummary(organizationId: string): Promise<DataQualitySummary> {
    const cached = await this.getCachedSummary(organizationId);
    if (cached) return cached;

    return {
      score: 100,
      criticalCount: 0,
      warningCount: 0,
      topIssues: ['Henüz veri kalitesi kontrolü yapılmadı — /dashboard/data-quality'],
    };
  }

  private async getCachedSummary(organizationId: string): Promise<DataQualitySummary | null> {
    const insight = await this.prisma.aiInsight.findFirst({
      where: { organizationId, insightType: 'data_quality_report' },
      orderBy: { createdAt: 'desc' },
    });
    if (!insight) return null;

    const maxAgeMs = 6 * 3600000;
    if (Date.now() - insight.createdAt.getTime() > maxAgeMs) return null;

    try {
      const report = JSON.parse(insight.content) as DataQualityReport;
      return {
        score: report.score,
        criticalCount: report.summary.critical,
        warningCount: report.summary.warning,
        topIssues: report.checks
          .filter((check) => check.severity !== 'ok')
          .slice(0, 5)
          .map((check) => check.message),
      };
    } catch {
      return null;
    }
  }

  async runNightlyForAllOrganizations() {
    const organizations = await this.prisma.organization.findMany({ select: { id: true } });
    let processed = 0;

    for (const org of organizations) {
      try {
        await this.runReport(org.id, 'system', true);
        await this.runRemediation(org.id);
        processed += 1;
      } catch (error) {
        this.logger.error(
          `Nightly data quality failed org=${org.id}`,
          error instanceof Error ? error.message : error,
        );
      }
    }

    this.logger.log(`Nightly data quality completed: ${processed}/${organizations.length}`);
    return { processed, total: organizations.length };
  }

  /**
   * Auto Remediation. Every action is idempotent — a `DataQualityRemediation`
   * row keyed on (organizationId, checkId, entityId) is written before/after
   * each fix so re-running this (nightly, or on demand) never double-applies.
   */
  async runRemediation(organizationId: string, userId?: string): Promise<RemediationResult[]> {
    if (userId) await this.organizationAccess.verifyAccess(organizationId, userId);
    if (this.demoData.isEnabled()) {
      return [{ action: 'skipped_demo_mode', applied: 0, skipped: 0, details: [] }];
    }

    const results = await Promise.all([
      this.remediateMissingCampaigns(organizationId),
      this.remediateLeadsWithoutSnapshot(organizationId),
      this.remediatePendingOfflineUploads(organizationId),
      this.remediateDuplicateVisitors(organizationId),
    ]);

    this.logger.log(
      `Remediation completed org=${organizationId}: ${results.map((r) => `${r.action}=${r.applied}`).join(', ')}`,
    );
    return results;
  }

  private async recordRemediation(
    organizationId: string,
    checkId: string,
    entityId: string,
    action: string,
    detail?: Record<string, unknown>,
  ): Promise<boolean> {
    const existing = await this.prisma.dataQualityRemediation.findUnique({
      where: { organizationId_checkId_entityId: { organizationId, checkId, entityId } },
    });
    if (existing) return false;
    try {
      await this.prisma.dataQualityRemediation.create({
        data: { organizationId, checkId, entityId, action, detail: detail as never },
      });
      return true;
    } catch {
      // Unique-constraint race with a concurrent remediation pass — already handled.
      return false;
    }
  }

  /** Campaign Missing -> Retry Attribution: backfills utmCampaign on gclid events from a
   * sibling event carrying the same gclid that *does* have campaign data. */
  private async remediateMissingCampaigns(organizationId: string): Promise<RemediationResult> {
    const affected = await this.prisma.marketingEvent.findMany({
      where: { organizationId, gclid: { not: null }, utmCampaign: null },
      select: { id: true, gclid: true, personId: true },
      take: 200,
    });

    let applied = 0;
    const details: string[] = [];
    for (const event of affected) {
      const isNew = await this.recordRemediation(organizationId, 'gclid_campaign', event.id, 'RETRY_ATTRIBUTION');
      if (!isNew) continue;

      const sibling = await this.prisma.marketingEvent.findFirst({
        where: { organizationId, gclid: event.gclid, utmCampaign: { not: null } },
        orderBy: { occurredAt: 'desc' },
      });
      if (!sibling?.utmCampaign) continue;

      await this.prisma.marketingEvent.update({
        where: { id: event.id },
        data: { utmCampaign: sibling.utmCampaign, utmSource: sibling.utmSource ?? undefined, utmMedium: sibling.utmMedium ?? undefined },
      });
      applied += 1;
      details.push(`event ${event.id} backfilled campaign "${sibling.utmCampaign}" from gclid match`);
    }

    return { action: 'retry_attribution_campaign', applied, skipped: affected.length - applied, details };
  }

  /** Lead Exists, No Snapshot -> Create Snapshot. */
  private async remediateLeadsWithoutSnapshot(organizationId: string): Promise<RemediationResult> {
    const leadEvents = await this.prisma.marketingEvent.findMany({
      where: { organizationId, eventType: MarketingEventType.LEAD_CREATED, personId: { not: null } },
      select: { id: true, personId: true },
      take: 200,
      orderBy: { occurredAt: 'desc' },
    });

    let applied = 0;
    const details: string[] = [];
    for (const lead of leadEvents) {
      if (!lead.personId) continue;
      const existingSnapshot = await this.prisma.attributionSnapshot.findFirst({
        where: { organizationId, entityType: AttributionSnapshotEntity.LEAD, entityId: lead.id },
      });
      if (existingSnapshot) continue;

      const isNew = await this.recordRemediation(organizationId, 'lead_snapshot_missing', lead.id, 'CREATE_SNAPSHOT');
      if (!isNew) continue;

      await this.attributionService.createSnapshot({
        organizationId,
        personId: lead.personId,
        entityType: AttributionSnapshotEntity.LEAD,
        entityId: lead.id,
        source: 'data_quality_remediation',
      });
      applied += 1;
      details.push(`lead event ${lead.id} snapshot created`);
    }

    return { action: 'create_lead_snapshot', applied, skipped: leadEvents.length - applied, details };
  }

  /** Pending Offline Upload -> Requeue (both stuck PENDING and elapsed RETRYING rows). */
  private async remediatePendingOfflineUploads(organizationId: string): Promise<RemediationResult> {
    const stalePending = await this.prisma.offlineConversion.findMany({
      where: {
        organizationId,
        status: OfflineConversionStatus.PENDING,
        createdAt: { lte: new Date(Date.now() - 15 * 60_000) },
      },
      take: 200,
    });

    let applied = 0;
    const details: string[] = [];
    for (const item of stalePending) {
      const isNew = await this.recordRemediation(organizationId, 'offline_conversion_stuck_pending', item.id, 'REQUEUE');
      if (!isNew) continue;
      await this.offlineConversionsService.retry(organizationId, item.id);
      applied += 1;
      details.push(`offline conversion ${item.id} requeued (stuck pending)`);
    }

    const swept = await this.offlineConversionsService.sweepDueRetries(organizationId);
    details.push(`${swept.swept} due retries swept`);

    return { action: 'requeue_offline_conversions', applied: applied + swept.swept, skipped: 0, details };
  }

  /** Duplicate Visitor -> Queue Manual Review (logged, not auto-merged — merges always require human/authenticated proof). */
  private async remediateDuplicateVisitors(organizationId: string): Promise<RemediationResult> {
    const duplicates = await this.prisma.visitor.groupBy({
      by: ['deviceFingerprint'],
      where: { organizationId, deviceFingerprint: { not: null } },
      having: { deviceFingerprint: { _count: { gt: 1 } } },
    });

    let applied = 0;
    const details: string[] = [];
    for (const dup of duplicates) {
      const key = dup.deviceFingerprint ?? 'unknown';
      const isNew = await this.recordRemediation(organizationId, 'duplicate_visitor', key, 'QUEUE_MANUAL_REVIEW', {
        fingerprint: key,
      });
      if (!isNew) continue;
      applied += 1;
      details.push(`fingerprint ${key} queued for manual identity review`);
    }

    return { action: 'queue_manual_review_duplicate_visitor', applied, skipped: duplicates.length - applied, details };
  }

  async getRemediationHistory(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    return this.prisma.dataQualityRemediation.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  private async buildReport(organizationId: string): Promise<DataQualityReport> {
    const checks = await Promise.all([
      this.checkStaleSync(organizationId),
      this.checkPersonsWithoutContact(organizationId),
      this.checkQuotesWithoutPerson(organizationId),
      this.checkPaymentsWithoutPerson(organizationId),
      this.checkMissingUtm(organizationId),
      this.checkTimelineCoverage(organizationId),
      this.checkVisitorsWithoutSessions(organizationId),
      this.checkGclidWithoutCampaign(organizationId),
      this.checkDuplicateVisitorFingerprints(organizationId),
      this.checkRecentSyncErrors(organizationId),
    ]);

    const summary = {
      ok: checks.filter((c) => c.severity === 'ok').length,
      warning: checks.filter((c) => c.severity === 'warning').length,
      critical: checks.filter((c) => c.severity === 'critical').length,
    };

    return {
      organizationId,
      score: this.calculateScore(checks),
      checkedAt: new Date().toISOString(),
      checks,
      summary,
    };
  }

  private calculateScore(checks: QualityCheck[]): number {
    let score = 100;
    for (const check of checks) {
      if (check.severity === 'critical') score -= 15;
      if (check.severity === 'warning') score -= 5;
    }
    return Math.max(0, Math.min(100, score));
  }

  private check(id: string, label: string, severity: QualitySeverity, message: string, recommendation?: string, value?: number | string): QualityCheck {
    return { id, label, severity, message, recommendation, value };
  }

  private async checkStaleSync(organizationId: string): Promise<QualityCheck> {
    const accounts = await this.prisma.connectedAccount.findMany({
      where: { organizationId, status: 'ACTIVE' },
    });

    if (!accounts.length) {
      return this.check(
        'stale_sync',
        'Entegrasyon sync',
        'warning',
        'Aktif bağlı hesap yok',
        'Entegrasyonlar sayfasından en az bir kaynak bağlayın.',
      );
    }

    const stale = accounts.filter((account) => {
      if (!account.lastSyncAt) return true;
      const hours = (Date.now() - account.lastSyncAt.getTime()) / 3600000;
      return hours > STALE_SYNC_HOURS;
    });

    if (!stale.length) {
      return this.check('stale_sync', 'Entegrasyon sync', 'ok', 'Tüm aktif entegrasyonlar güncel');
    }

    return this.check(
      'stale_sync',
      'Entegrasyon sync',
      stale.length === accounts.length ? 'critical' : 'warning',
      `${stale.length}/${accounts.length} entegrasyon 48 saatten eski sync`,
      'Entegrasyonlar veya sync geçmişinden manuel sync tetikleyin.',
      stale.length,
    );
  }

  private async checkPersonsWithoutContact(organizationId: string): Promise<QualityCheck> {
    const [missing, total] = await Promise.all([
      this.prisma.person.count({
        where: { organizationId, primaryPhone: null, primaryEmail: null },
      }),
      this.prisma.person.count({ where: { organizationId } }),
    ]);

    if (!total) {
      return this.check('person_contact', 'Kişi iletişim bilgisi', 'warning', 'Henüz kişi kaydı yok');
    }

    if (!missing) {
      return this.check('person_contact', 'Kişi iletişim bilgisi', 'ok', 'Tüm kişilerde telefon veya e-posta var');
    }

    const ratio = missing / total;
    return this.check(
      'person_contact',
      'Kişi iletişim bilgisi',
      ratio > 0.2 ? 'critical' : 'warning',
      `${missing}/${total} kişide telefon/e-posta eksik`,
      'Form ve CRM kaynaklarında iletişim alanlarını zorunlu yapın.',
      missing,
    );
  }

  private async checkQuotesWithoutPerson(organizationId: string): Promise<QualityCheck> {
    const count = await this.prisma.quote.count({
      where: { organizationId, personId: null },
    });

    if (!count) {
      return this.check('quote_person', 'Teklif eşleşmesi', 'ok', 'Tüm teklifler bir kişiye bağlı');
    }

    return this.check(
      'quote_person',
      'Teklif eşleşmesi',
      count > 5 ? 'critical' : 'warning',
      `${count} teklif kişi eşleşmesi olmadan duruyor`,
      'Lead matching kurallarını ve teklif import alanlarını kontrol edin.',
      count,
    );
  }

  private async checkPaymentsWithoutPerson(organizationId: string): Promise<QualityCheck> {
    const count = await this.prisma.payment.count({
      where: { organizationId, personId: null },
    });

    if (!count) {
      return this.check('payment_person', 'Ödeme eşleşmesi', 'ok', 'Tüm ödemeler bir kişiye bağlı');
    }

    return this.check(
      'payment_person',
      'Ödeme eşleşmesi',
      count > 5 ? 'critical' : 'warning',
      `${count} ödeme kişi eşleşmesi olmadan duruyor`,
      'Ödeme API/CSV import alanlarında telefon veya müşteri ID eşleşmesini doğrulayın.',
      count,
    );
  }

  private async checkMissingUtm(organizationId: string): Promise<QualityCheck> {
    const [withEvents, withSignal] = await Promise.all([
      this.prisma.person.count({
        where: { organizationId, marketingEvents: { some: {} } },
      }),
      this.prisma.person.count({
        where: {
          organizationId,
          marketingEvents: {
            some: {
              OR: [
                { utmSource: { not: null } },
                { utmCampaign: { not: null } },
                { gclid: { not: null } },
                { landingUrl: { not: null } },
              ],
            },
          },
        },
      }),
    ]);

    if (!withEvents) {
      return this.check('missing_utm', 'Attribution sinyali', 'warning', 'Marketing event kaydı yok');
    }

    const missing = withEvents - withSignal;
    if (missing <= 0) {
      return this.check('missing_utm', 'Attribution sinyali', 'ok', 'Marketing event olan kişilerde UTM/GCLID sinyali mevcut');
    }

    return this.check(
      'missing_utm',
      'Attribution sinyali',
      missing / withEvents > 0.3 ? 'critical' : 'warning',
      `${missing}/${withEvents} kişide marketing event var ama UTM/GCLID yok`,
      'Landing URL tracking ve form hidden UTM alanlarını kontrol edin.',
      missing,
    );
  }

  private async checkTimelineCoverage(organizationId: string): Promise<QualityCheck> {
    const [timelineCount, marketingCount] = await Promise.all([
      this.prisma.timelineEntry.count({ where: { organizationId } }),
      this.prisma.marketingEvent.count({ where: { organizationId } }),
    ]);

    if (!marketingCount) {
      return this.check('timeline_coverage', 'Timeline kapsamı', 'warning', 'Marketing event yok — timeline backfill bekliyor olabilir');
    }

    const ratio = timelineCount / marketingCount;
    if (ratio >= 0.8) {
      return this.check(
        'timeline_coverage',
        'Timeline kapsamı',
        'ok',
        `Timeline ${timelineCount} kayıt / ${marketingCount} marketing event`,
        undefined,
        `${Math.round(ratio * 100)}%`,
      );
    }

    return this.check(
      'timeline_coverage',
      'Timeline kapsamı',
      ratio < 0.5 ? 'critical' : 'warning',
      `Timeline kapsamı düşük (${timelineCount}/${marketingCount})`,
      'POST /timeline/backfill/:organizationId endpointini çalıştırın.',
      `${Math.round(ratio * 100)}%`,
    );
  }

  private async checkVisitorsWithoutSessions(organizationId: string): Promise<QualityCheck> {
    const count = await this.prisma.visitor.count({
      where: { organizationId, sessions: { none: {} } },
    });
    return count
      ? this.check('visitor_session', 'Visitor session bütünlüğü', 'warning', `${count} visitor kaydında session yok`, 'GTM session_start olayını ve backfill işlemini kontrol edin.', count)
      : this.check('visitor_session', 'Visitor session bütünlüğü', 'ok', 'Tüm visitor kayıtlarında en az bir session var');
  }

  private async checkGclidWithoutCampaign(organizationId: string): Promise<QualityCheck> {
    const count = await this.prisma.marketingEvent.count({
      where: { organizationId, gclid: { not: null }, utmCampaign: null },
    });
    return count
      ? this.check('gclid_campaign', 'GCLID campaign eşleşmesi', 'warning', `${count} GCLID kaydında campaign yok`, 'Google Ads click parametrelerini ve campaign mapping projeksiyonunu doğrulayın.', count)
      : this.check('gclid_campaign', 'GCLID campaign eşleşmesi', 'ok', 'GCLID kayıtlarında campaign sinyali mevcut');
  }

  private async checkDuplicateVisitorFingerprints(organizationId: string): Promise<QualityCheck> {
    const duplicates = await this.prisma.visitor.groupBy({
      by: ['deviceFingerprint'],
      where: { organizationId, deviceFingerprint: { not: null } },
      having: { deviceFingerprint: { _count: { gt: 1 } } },
    });
    return duplicates.length
      ? this.check('duplicate_visitor', 'Duplicate visitor', 'warning', `${duplicates.length} fingerprint birden fazla visitor kaydında`, 'Yüksek güvenli identity matching kayıtlarını inceleyin.', duplicates.length)
      : this.check('duplicate_visitor', 'Duplicate visitor', 'ok', 'Duplicate visitor fingerprint bulunamadı');
  }

  private async checkRecentSyncErrors(organizationId: string): Promise<QualityCheck> {
    const since = new Date(Date.now() - 86400000);
    const accountIds = (
      await this.prisma.connectedAccount.findMany({
        where: { organizationId },
        select: { id: true },
      })
    ).map((a) => a.id);

    const errorCount = await this.prisma.syncLog.count({
      where: {
        status: 'error',
        startedAt: { gte: since },
        OR: [
          ...(accountIds.length ? [{ connectedAccountId: { in: accountIds } }] : []),
          { organizationId, connectedAccountId: null },
        ],
      },
    });

    if (!errorCount) {
      return this.check('sync_errors', 'Sync hataları (24s)', 'ok', 'Son 24 saatte sync hatası yok');
    }

    return this.check(
      'sync_errors',
      'Sync hataları (24s)',
      errorCount > 3 ? 'critical' : 'warning',
      `Son 24 saatte ${errorCount} sync hatası`,
      'Sync geçmişi ve entegrasyon ayarlarını kontrol edin.',
      errorCount,
    );
  }
}
