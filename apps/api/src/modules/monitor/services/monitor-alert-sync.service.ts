import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { MonitorNotificationService } from './monitor-notification.service';
import { getSmartIssue } from './issue-catalog';
import { AlertEvidence, suppressRedundantFindings } from './issue-evidence';
import { isRobotsFullSiteIssueCode } from '../checkers/audit-legacy-map';

export type ScanFinding = {
  landingPageUrl: string;
  issueCode: string;
  evidence?: AlertEvidence;
};

export type EnrichedFinding = ScanFinding & {
  title: string;
  userMessage: string;
  suggestion: string;
  severity: 'WARNING' | 'CRITICAL';
};

@Injectable()
export class MonitorAlertSyncService {
  private readonly logger = new Logger(MonitorAlertSyncService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly monitorNotification: MonitorNotificationService,
  ) {}

  hostnameFromUrl(url: string): string {
    try {
      return new URL(url).hostname;
    } catch {
      return url.replace(/^https?:\/\//, '').split('/')[0] || url;
    }
  }

  normalizeLandingUrl(url: string): string {
    try {
      const u = new URL(url);
      u.hash = '';
      u.search = '';
      const path = u.pathname.replace(/\/+$/, '') || '';
      return `${u.protocol}//${u.hostname}${path}`;
    } catch {
      return url.trim().replace(/\/+$/, '') || url;
    }
  }

  /** @deprecated use normalizeLandingUrl */
  canonicalLandingUrl(url: string): string {
    return this.normalizeLandingUrl(url);
  }

  landingKey(issueCode: string, landingPageUrl: string): string {
    if (isRobotsFullSiteIssueCode(issueCode) || issueCode === 'ROBOTS_BLOCKED') {
      return `${issueCode}::${this.hostnameFromUrl(landingPageUrl)}`;
    }
    return `${issueCode}::${this.normalizeLandingUrl(landingPageUrl)}`;
  }

  alertKey(issueCode: string, landingPageUrl: string): string {
    return this.landingKey(issueCode, landingPageUrl);
  }

  enrichFinding(finding: ScanFinding): EnrichedFinding {
    const issue = getSmartIssue(finding.issueCode);
    const normalizedUrl = this.normalizeLandingUrl(finding.landingPageUrl);
    let displayLabel = normalizedUrl;
    try {
      const u = new URL(normalizedUrl);
      displayLabel =
        u.pathname === '/' || !u.pathname.replace(/\/+$/, '')
          ? u.hostname
          : `${u.hostname}${u.pathname.replace(/\/+$/, '')}`;
    } catch {
      /* keep normalizedUrl */
    }

    return {
      ...finding,
      landingPageUrl: normalizedUrl,
      title: issue.title,
      userMessage: `${displayLabel} — ${issue.userMessage}`,
      suggestion: issue.suggestion,
      severity: issue.severity,
    };
  }

  dedupeFindings(findings: ScanFinding[]): ScanFinding[] {
    const filtered = suppressRedundantFindings(findings);
    const map = new Map<string, ScanFinding>();
    for (const finding of filtered) {
      const normalized: ScanFinding = {
        issueCode: finding.issueCode,
        landingPageUrl: this.normalizeLandingUrl(finding.landingPageUrl),
        evidence: finding.evidence,
      };
      map.set(this.alertKey(normalized.issueCode, normalized.landingPageUrl), normalized);
    }
    return [...map.values()];
  }

  orgAlertKey(issueCode: string, landingPageUrl: string): string {
    return this.landingKey(issueCode, landingPageUrl);
  }

  async consolidateOrganizationAlerts(organizationId: string) {
    const active = await this.prisma.monitorAlert.findMany({
      where: { monitorSite: { organizationId }, isActive: true },
      orderBy: { updatedAt: 'desc' },
    });

    const fullSiteHosts = new Set(
      active
        .filter((a) => isRobotsFullSiteIssueCode(a.issueCode))
        .map((a) => this.hostnameFromUrl(a.landingPageUrl ?? '')),
    );

    const keepByKey = new Map<string, (typeof active)[number]>();
    const staleIds: string[] = [];

    for (const alert of active) {
      const host = this.hostnameFromUrl(alert.landingPageUrl ?? '');
      if (alert.issueCode === 'ROBOTS_BLOCKED' && fullSiteHosts.has(host)) {
        staleIds.push(alert.id);
        continue;
      }

      const key = this.orgAlertKey(alert.issueCode, alert.landingPageUrl ?? '');
      const existing = keepByKey.get(key);
      if (!existing) {
        keepByKey.set(key, alert);
        continue;
      }

      const rank = (a: (typeof active)[number]) =>
        (a.severity === 'CRITICAL' ? 100 : 0) + a.updatedAt.getTime() / 1_000_000_000_000;
      const prefer = rank(alert) >= rank(existing) ? alert : existing;
      const drop = prefer.id === alert.id ? existing : alert;

      staleIds.push(drop.id);
      keepByKey.set(key, prefer);
    }

    if (staleIds.length > 0) {
      await this.prisma.monitorAlert.updateMany({
        where: { id: { in: [...new Set(staleIds)] } },
        data: {
          isActive: false,
          resolvedAt: new Date(),
          resolvedSource: 'SCAN',
          resolutionMessage: 'Aynı sorun için yinelenen uyarı birleştirildi — otomatik kapatıldı.',
        },
      });
    }
  }

  sortFindings(findings: EnrichedFinding[]): EnrichedFinding[] {
    const rank = (severity: EnrichedFinding['severity']) => (severity === 'CRITICAL' ? 0 : 1);
    return [...findings].sort((a, b) => rank(a.severity) - rank(b.severity));
  }

  private async findActiveAlertByKey(monitorSiteId: string, issueCode: string, landingPageUrl: string) {
    const key = this.alertKey(issueCode, landingPageUrl);
    const active = await this.prisma.monitorAlert.findMany({
      where: { monitorSiteId, issueCode, isActive: true },
    });
    return active.find((alert) => this.alertKey(alert.issueCode, alert.landingPageUrl ?? '') === key) ?? null;
  }

  async consolidateDuplicateAlerts(monitorSiteId: string) {
    const active = await this.prisma.monitorAlert.findMany({
      where: { monitorSiteId, isActive: true },
      orderBy: { updatedAt: 'desc' },
    });

    const keepIds = new Set<string>();
    const staleIds: string[] = [];

    for (const alert of active) {
      const key = this.alertKey(alert.issueCode, alert.landingPageUrl ?? '');
      if (keepIds.has(key)) {
        staleIds.push(alert.id);
        continue;
      }
      keepIds.add(key);
    }

    if (staleIds.length > 0) {
      await this.prisma.monitorAlert.updateMany({
        where: { id: { in: staleIds } },
        data: {
          isActive: false,
          resolvedAt: new Date(),
          resolvedSource: 'SCAN',
          resolutionMessage: 'Yinelenen uyarı birleştirildi — otomatik kapatıldı.',
        },
      });
    }
  }

  async syncScanAlerts(monitorSiteId: string, findings: ScanFinding[], scanReportId?: string) {
    const site = await this.prisma.monitorSite.findUnique({
      where: { id: monitorSiteId },
      select: { organizationId: true },
    });
    if (!site) return;

    const unique = this.dedupeFindings(findings);
    const activeKeys = new Set(unique.map((f) => this.alertKey(f.issueCode, f.landingPageUrl)));

    for (const finding of unique) {
      const content = this.enrichFinding(finding);
      const existing = await this.findActiveAlertByKey(monitorSiteId, finding.issueCode, finding.landingPageUrl);

      if (existing) {
        await this.prisma.monitorAlert.update({
          where: { id: existing.id },
          data: {
            landingPageUrl: content.landingPageUrl,
            title: content.title,
            userMessage: content.userMessage,
            suggestion: content.suggestion,
            severity: content.severity,
            scanReportId: scanReportId ?? existing.scanReportId,
            evidence: (finding.evidence as object | undefined) ?? existing.evidence ?? undefined,
            resolvedAt: null,
            resolvedSource: null,
            resolutionMessage: null,
          },
        });
        continue;
      }

      const reactivated = await this.prisma.monitorAlert.findFirst({
        where: {
          monitorSiteId,
          issueCode: finding.issueCode,
          isActive: false,
          landingPageUrl: content.landingPageUrl,
        },
        orderBy: { resolvedAt: 'desc' },
      });

      if (reactivated) {
        await this.prisma.monitorAlert.update({
          where: { id: reactivated.id },
          data: {
            isActive: true,
            title: content.title,
            userMessage: content.userMessage,
            suggestion: content.suggestion,
            severity: content.severity,
            scanReportId: scanReportId ?? null,
            evidence: (finding.evidence as object | undefined) ?? reactivated.evidence ?? undefined,
            resolvedAt: null,
            resolvedSource: null,
            resolutionMessage: null,
          },
        });
        continue;
      }

      const alert = await this.prisma.monitorAlert.create({
        data: {
          monitorSiteId,
          issueCode: finding.issueCode,
          landingPageUrl: content.landingPageUrl,
          scanReportId: scanReportId ?? null,
          severity: content.severity,
          title: content.title,
          userMessage: content.userMessage,
          suggestion: content.suggestion,
          evidence: finding.evidence as object | undefined,
        },
      });

      try {
        await this.monitorNotification.notifyAlert(site.organizationId, {
          id: alert.id,
          title: alert.title,
          userMessage: alert.userMessage,
          issueCode: alert.issueCode,
          monitorSiteId,
        });
      } catch (err) {
        this.logger.warn(`Notification failed: ${err instanceof Error ? err.message : err}`);
      }
    }

    const activeAlerts = await this.prisma.monitorAlert.findMany({
      where: { monitorSiteId, isActive: true },
      select: { id: true, issueCode: true, landingPageUrl: true },
    });

    const staleIds = activeAlerts
      .filter((alert) => !activeKeys.has(this.alertKey(alert.issueCode, alert.landingPageUrl ?? '')))
      .map((alert) => alert.id);

    if (staleIds.length > 0) {
      await this.prisma.monitorAlert.updateMany({
        where: { id: { in: staleIds } },
        data: {
          isActive: false,
          resolvedAt: new Date(),
          resolvedSource: 'SCAN',
          resolutionMessage: 'Son taramada sorun görülmedi — otomatik kapatıldı.',
        },
      });
    }

    if (unique.length === 0) {
      await this.prisma.monitorAlert.updateMany({
        where: { monitorSiteId, isActive: true },
        data: {
          isActive: false,
          resolvedAt: new Date(),
          resolvedSource: 'SCAN',
          resolutionMessage: 'Son taramada sorun bulunmadı — tüm uyarılar kapatıldı.',
        },
      });
    }

    await this.consolidateDuplicateAlerts(monitorSiteId);
  }

  async createScanReport(
    monitorSiteId: string,
    score: number,
    pagesChecked: number,
    findings: ScanFinding[],
    overview?: object,
  ) {
    const unique = this.dedupeFindings(findings);
    const enriched = this.sortFindings(unique.map((finding) => this.enrichFinding(finding)));
    const criticalCount = enriched.filter((f) => f.severity === 'CRITICAL').length;
    const warningCount = enriched.length - criticalCount;

    const summary =
      enriched.length === 0
        ? `${pagesChecked} landing URL tarandı — sorun bulunmadı.`
        : `${pagesChecked} landing URL tarandı — ${criticalCount} kritik, ${warningCount} uyarı.`;

    return this.prisma.monitorScanReport.create({
      data: {
        monitorSiteId,
        score,
        pagesChecked,
        issueCount: enriched.length,
        summary,
        findings: enriched as object,
        overview: overview ?? undefined,
      },
    });
  }
}
