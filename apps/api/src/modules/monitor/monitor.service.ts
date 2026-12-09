import { Injectable, NotFoundException, BadRequestException, Optional, Inject } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { IntegrationProvider } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { MonitorSiteRepository } from './repositories/monitor-site.repository';
import { MonitorDiscoveryService } from './services/monitor-discovery.service';
import { LandingPageService } from './services/landing-page.service';
import { HealthCheckService } from './services/health-check.service';
import { MonitorNotificationService } from './services/monitor-notification.service';
import { MonitorTelegramReportService, SiteCheckSummary } from './services/monitor-telegram-report.service';
import { MONITOR_QUEUE, MONITOR_JOB } from './monitor.constants';
import { filterUrlsForSite } from './utils/monitor-url.utils';
import {
  auditResultsFromHealthCheck,
  buildScanOverview,
  type ScanOverviewRow,
} from './services/scan-overview.builder';

@Injectable()
export class MonitorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly siteRepository: MonitorSiteRepository,
    private readonly discovery: MonitorDiscoveryService,
    private readonly landingPageService: LandingPageService,
    private readonly healthCheck: HealthCheckService,
    private readonly monitorNotification: MonitorNotificationService,
    private readonly monitorTelegram: MonitorTelegramReportService,
    @Optional() @InjectQueue(MONITOR_QUEUE) private readonly monitorQueue?: Queue,
  ) {}

  async listSites(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    return this.siteRepository.findByOrganization(organizationId);
  }

  async createSite(organizationId: string, userId: string, url: string, name?: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);

    let normalizedUrl = url.trim();
    if (!normalizedUrl.startsWith('http')) {
      normalizedUrl = `https://${normalizedUrl}`;
    }

    let hostname: string;
    try {
      hostname = new URL(normalizedUrl).hostname;
    } catch {
      throw new BadRequestException('Geçersiz URL');
    }

    const site = await this.siteRepository.create({
      organizationId,
      url: normalizedUrl,
      name: name?.trim() || hostname,
    });

    const discovered = await this.discovery.discoverLandingPages(organizationId, normalizedUrl);
    await this.landingPageService.syncLandingPages(site.id, discovered.urls);

    return this.siteRepository.findById(site.id);
  }

  async getSite(organizationId: string, siteId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const site = await this.siteRepository.findById(siteId);
    if (!site || site.organizationId !== organizationId) {
      throw new NotFoundException('Site bulunamadı');
    }

    let ga4Account: { id: string; accountName: string | null; externalAccountId: string | null } | null = null;
    if (site.ga4AccountId) {
      ga4Account = await this.prisma.connectedAccount.findFirst({
        where: { id: site.ga4AccountId, organizationId, provider: IntegrationProvider.GA4 },
        select: { id: true, accountName: true, externalAccountId: true },
      });
    }

    const [summaries, latestReport] = await Promise.all([
      this.buildSiteScoreSummaries([siteId]),
      this.prisma.monitorScanReport.findFirst({
        where: { monitorSiteId: siteId },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return { ...site, ga4Account, scoreSummary: summaries.get(siteId) ?? null, latestScanReport: latestReport };
  }

  private async validateLinkedAccount(
    organizationId: string,
    accountId: string | undefined,
    provider: IntegrationProvider,
    adsAccountOnly = false,
  ) {
    if (!accountId) return;
    const account = await this.prisma.connectedAccount.findFirst({
      where: { id: accountId, organizationId, provider },
    });
    if (!account) {
      throw new BadRequestException('Geçersiz bağlı hesap');
    }
    if (adsAccountOnly) {
      const metadata = account.metadata as { type?: string } | null;
      if (metadata?.type && metadata.type !== 'ads_account') {
        throw new BadRequestException('Google Ads müşteri hesabı seçilmelidir');
      }
    }
  }

  async linkAccounts(
    organizationId: string,
    siteId: string,
    userId: string,
    connectedAccountId?: string,
    ga4AccountId?: string,
  ) {
    await this.getSite(organizationId, siteId, userId);
    await this.validateLinkedAccount(organizationId, connectedAccountId, IntegrationProvider.GOOGLE_ADS, true);
    await this.validateLinkedAccount(organizationId, ga4AccountId, IntegrationProvider.GA4);

    const updated = await this.siteRepository.update(siteId, {
      connectedAccountId: connectedAccountId ?? null,
      ga4AccountId: ga4AccountId ?? null,
    });

    const discovered = await this.discovery.discoverLandingPages(
      organizationId,
      updated.url,
      connectedAccountId,
    );
    await this.landingPageService.syncLandingPages(siteId, discovered.urls);

    return this.getSite(organizationId, siteId, userId);
  }

  async startMonitoring(organizationId: string, siteId: string, userId: string) {
    await this.getSite(organizationId, siteId, userId);
    await this.siteRepository.update(siteId, { monitoringActive: true });
    return this.triggerCheck(organizationId, siteId, userId);
  }

  async triggerCheck(organizationId: string, siteId: string, userId: string) {
    const site = await this.getSite(organizationId, siteId, userId);

    const discovered = await this.discovery.discoverLandingPages(
      organizationId,
      String(site.url),
      (site.connectedAccountId as string | null | undefined) ?? undefined,
    );
    await this.landingPageService.syncLandingPages(siteId, discovered.urls);
    const scopedUrls = filterUrlsForSite(String(site.url), discovered.urls);

    if (this.monitorQueue) {
      await this.monitorQueue.add(MONITOR_JOB.RUN_SITE, { monitorSiteId: siteId, organizationId });
      return {
        queued: true,
        message: `${site.name} için kontrol kuyruğa alındı (${scopedUrls.length} URL)`,
        urlsForSite: scopedUrls.length,
      };
    }

    const result = await this.healthCheck.runSiteCheck(siteId);
    await this.healthCheck.reconcileOrganizationAlerts(organizationId);
    const summary = await this.buildSiteCheckSummary(siteId, result.score, result.issueCount);
    const telegram = await this.monitorTelegram.sendCheckReport(organizationId, 'manual_site', [summary]);
    return { queued: false, ...result, telegram, siteName: site.name };
  }

  async triggerCheckAll(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    return this.triggerCheckAllForBot(organizationId);
  }

  async triggerCheckAllForBot(organizationId: string) {
    const sites = await this.prisma.monitorSite.findMany({
      where: { organizationId },
      select: { id: true, name: true, url: true, connectedAccountId: true },
      orderBy: { createdAt: 'asc' },
    });

    if (sites.length === 0) {
      return { sitesChecked: 0, results: [], message: 'İzlenen site yok' };
    }

    const primarySite =
      sites.find((s) => /www\./i.test(s.url)) ??
      sites.find((s) => !/^(adv|ads|lp|landing)\./i.test(new URL(s.url).hostname)) ??
      sites[0];

    const discovered = await this.discovery.discoverLandingPages(
      organizationId,
      primarySite.url,
      primarySite.connectedAccountId,
    );

    for (const site of sites) {
      await this.landingPageService.syncLandingPages(site.id, discovered.urls);
    }

    const results: Array<Record<string, unknown>> = [];

    if (this.monitorQueue) {
      for (const site of sites) {
        await this.monitorQueue.add(MONITOR_JOB.RUN_SITE, {
          monitorSiteId: site.id,
          organizationId,
        });
        results.push({ siteId: site.id, siteName: site.name, queued: true });
      }
    } else {
      const orgCheck = await this.healthCheck.runOrganizationLandingChecks(organizationId);
      results.push({
        organizationId,
        urlsChecked: orgCheck.urlsChecked,
        score: orgCheck.avgScore,
        issueCount: orgCheck.issueCount,
        discovered: discovered.urls.length,
        byHost: discovered.byHost,
      });
    }

    if (!this.monitorQueue) {
      await this.healthCheck.reconcileOrganizationAlerts(organizationId);
    }

    const summaries: SiteCheckSummary[] = [];
    for (const site of sites) {
      const refreshed = await this.prisma.monitorSite.findUnique({
        where: { id: site.id },
        select: { healthScore: true },
      });
      const alertCount = await this.prisma.monitorAlert.count({
        where: { monitorSiteId: site.id, isActive: true },
      });
      summaries.push({
        siteId: site.id,
        siteName: site.name,
        url: site.url,
        score: refreshed?.healthScore ?? 0,
        issueCount: 0,
        alertCount,
      });
    }

    const telegram =
      summaries.length > 0
        ? await this.monitorTelegram.sendCheckReport(organizationId, 'manual_all', summaries)
        : { sent: false, reason: 'queued' as const };

    return {
      sitesChecked: sites.length,
      queued: Boolean(this.monitorQueue),
      results,
      telegram,
      message: this.monitorQueue
        ? `${sites.length} site kuyruğa alındı`
        : `${discovered.urls.length} landing URL keşfedildi, ${(results[0] as { urlsChecked?: number })?.urlsChecked ?? 0} sayfa analiz edildi`,
    };
  }

  async buildTelegramStatusMessage(organizationId: string): Promise<string> {
    const [org, sites, activeAlerts, landingCount] = await Promise.all([
      this.prisma.organization.findUnique({ where: { id: organizationId }, select: { name: true } }),
      this.prisma.monitorSite.findMany({
        where: { organizationId },
        select: { name: true, url: true, healthScore: true, lastCheckedAt: true, status: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.monitorAlert.findMany({
        where: { monitorSite: { organizationId }, isActive: true },
        orderBy: [{ severity: 'desc' }, { createdAt: 'desc' }],
        take: 6,
        include: { monitorSite: { select: { name: true } } },
      }),
      this.prisma.monitorLandingPage.count({ where: { monitorSite: { organizationId } } }),
    ]);

    const avgScore =
      sites.length > 0 ? Math.round(sites.reduce((s, x) => s + x.healthScore, 0) / sites.length) : 100;
    const lastCheck = sites
      .map((s) => s.lastCheckedAt)
      .filter(Boolean)
      .sort((a, b) => (b?.getTime() ?? 0) - (a?.getTime() ?? 0))[0];

    const lines: string[] = [
      '<b>📊 AdSphere Monitor — Durum</b>',
      '',
      `🏥 ${org?.name ?? 'Organizasyon'}`,
      `📈 Ortalama skor: <b>${avgScore}/100</b>`,
      `🌐 Site: <b>${sites.length}</b> · Landing URL: <b>${landingCount}</b>`,
      `🚨 Aktif uyarı: <b>${activeAlerts.length}${activeAlerts.length >= 6 ? '+' : ''}</b>`,
      lastCheck
        ? `🕐 Son kontrol: ${lastCheck.toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}`
        : '🕐 Son kontrol: henüz yok',
    ];

    if (sites.length > 0) {
      lines.push('', '<b>── Siteler ──</b>');
      for (const site of sites) {
        const icon = site.healthScore >= 80 ? '✅' : site.healthScore >= 50 ? '⚠️' : '🔴';
        lines.push(`${icon} ${site.name} — ${site.healthScore}/100`);
      }
    }

    if (activeAlerts.length > 0) {
      lines.push('', '<b>── Aktif uyarılar ──</b>');
      for (const alert of activeAlerts) {
        const icon = alert.severity === 'CRITICAL' ? '🔴' : '🟡';
        lines.push(`${icon} ${alert.title}`);
        lines.push(`   ${alert.monitorSite.name}`);
      }
    } else {
      lines.push('', '✅ Aktif uyarı yok.');
    }

    lines.push('', 'Tam tarama için: /kontrol');
    return lines.join('\n');
  }

  private async buildSiteCheckSummary(siteId: string, score: number, issueCount: number) {
    const site = await this.prisma.monitorSite.findUniqueOrThrow({
      where: { id: siteId },
      select: { id: true, name: true, url: true },
    });
    const alertCount = await this.prisma.monitorAlert.count({
      where: { monitorSiteId: siteId, isActive: true },
    });
    return {
      siteId: site.id,
      siteName: site.name,
      url: site.url,
      score,
      issueCount,
      alertCount,
    };
  }

  async deleteSite(organizationId: string, siteId: string, userId: string) {
    await this.getSite(organizationId, siteId, userId);
    await this.siteRepository.delete(siteId);
    return { deleted: true };
  }

  async getDashboard(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);

    await this.healthCheck.recalculateOrganizationScores(organizationId);

    const sites = await this.prisma.monitorSite.findMany({
      where: { organizationId },
      include: { _count: { select: { alerts: { where: { isActive: true } } } } },
    });

    const activeAlerts = await this.prisma.monitorAlert.count({
      where: { monitorSite: { organizationId }, isActive: true },
    });

    const rawChecks = await this.prisma.monitorHealthCheck.findMany({
      where: { monitorSite: { organizationId } },
      orderBy: { createdAt: 'desc' },
      take: 80,
      include: {
        monitorSite: { select: { name: true, url: true } },
        landingPage: { select: { url: true } },
      },
    });

    const seenPages = new Set<string>();
    const recentChecks: Array<(typeof rawChecks)[number] & { pageUrl: string }> = [];
    for (const check of rawChecks) {
      const pageUrl = check.landingPage?.url ?? check.monitorSite.url;
      const key = pageUrl.replace(/\/+$/, '') || pageUrl;
      if (seenPages.has(key)) continue;
      seenPages.add(key);
      recentChecks.push({ ...check, pageUrl });
      if (recentChecks.length >= 8) break;
    }

    const avgScore =
      sites.length > 0
        ? Math.round(sites.reduce((sum, s) => sum + s.healthScore, 0) / sites.length)
        : 100;

    const checkedSites = sites.filter((s) => s.lastCheckedAt).length;

    const scoreSummaries = await this.buildSiteScoreSummaries(sites.map((s) => s.id));

    return {
      totalSites: sites.length,
      activeSites: checkedSites > 0 ? checkedSites : sites.length,
      activeAlerts,
      averageScore: avgScore,
      sites: sites.map((s) => ({
        id: s.id,
        name: s.name,
        url: s.url,
        healthScore: s.healthScore,
        status: s.status,
        monitoringActive: s.monitoringActive,
        alertCount: s._count.alerts,
        lastCheckedAt: s.lastCheckedAt,
        scoreSummary: scoreSummaries.get(s.id) ?? null,
      })),
      recentChecks,
    };
  }

  private async buildSiteScoreSummaries(siteIds: string[]) {
    if (siteIds.length === 0) return new Map<string, Record<string, unknown>>();

    const [alerts, reports, landingCounts, recentChecks, siteRows] = await Promise.all([
      this.prisma.monitorAlert.findMany({
        where: { monitorSiteId: { in: siteIds }, isActive: true },
        orderBy: [{ severity: 'asc' }, { updatedAt: 'desc' }],
      }),
      this.prisma.monitorScanReport.findMany({
        where: { monitorSiteId: { in: siteIds } },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.monitorLandingPage.groupBy({
        by: ['monitorSiteId'],
        where: { monitorSiteId: { in: siteIds } },
        _count: { id: true },
      }),
      this.prisma.monitorHealthCheck.findMany({
        where: { monitorSiteId: { in: siteIds } },
        orderBy: { createdAt: 'desc' },
        take: siteIds.length * 3,
        select: { monitorSiteId: true, checks: true, createdAt: true },
      }),
      this.prisma.monitorSite.findMany({
        where: { id: { in: siteIds } },
        select: { id: true, url: true },
      }),
    ]);

    const latestReportBySite = new Map<string, (typeof reports)[number]>();
    for (const report of reports) {
      if (!latestReportBySite.has(report.monitorSiteId)) {
        latestReportBySite.set(report.monitorSiteId, report);
      }
    }

    const alertsBySite = new Map<string, typeof alerts>();
    for (const alert of alerts) {
      const bucket = alertsBySite.get(alert.monitorSiteId) ?? [];
      bucket.push(alert);
      alertsBySite.set(alert.monitorSiteId, bucket);
    }

    const landingCountBySite = new Map(
      landingCounts.map((row) => [row.monitorSiteId, row._count.id]),
    );

    const latestCheckBySite = new Map<string, (typeof recentChecks)[number]>();
    for (const check of recentChecks) {
      if (!latestCheckBySite.has(check.monitorSiteId)) {
        latestCheckBySite.set(check.monitorSiteId, check);
      }
    }

    const siteUrlById = new Map(siteRows.map((row) => [row.id, row.url]));

    const summaries = new Map<string, Record<string, unknown>>();

    for (const siteId of siteIds) {
      const siteAlerts = alertsBySite.get(siteId) ?? [];
      const criticalCount = siteAlerts.filter((a) => a.severity === 'CRITICAL').length;
      const warningCount = siteAlerts.length - criticalCount;
      const report = latestReportBySite.get(siteId);

      const topIssues = siteAlerts.slice(0, 5).map((alert) => ({
        id: alert.id,
        title: alert.title,
        severity: alert.severity,
        userMessage: alert.userMessage,
        issueCode: alert.issueCode,
        landingPageUrl: alert.landingPageUrl,
        suggestion: alert.suggestion,
        evidence: alert.evidence,
      }));

      let scoreExplanation: string;
      if (criticalCount > 0 || warningCount > 0) {
        const penalty = criticalCount * 5 + Math.round(warningCount * 1.2);
        scoreExplanation = `${criticalCount} kritik (−${criticalCount * 5}), ${warningCount} uyarı (−${Math.round(warningCount * 1.2)}) → tahmini −${penalty} puan`;
      } else if (report?.summary) {
        scoreExplanation = String(report.summary);
      } else {
        scoreExplanation = 'Aktif uyarı yok — skor son taramadan hesaplandı.';
      }

      let scanOverview = (report?.overview as ScanOverviewRow[] | null) ?? null;
      if (!scanOverview?.length) {
        const latestCheck = latestCheckBySite.get(siteId);
        if (latestCheck) {
          scanOverview = buildScanOverview(
            auditResultsFromHealthCheck(latestCheck.checks),
            siteUrlById.get(siteId),
          );
        }
      }

      summaries.set(siteId, {
        criticalCount,
        warningCount,
        landingPageCount: landingCountBySite.get(siteId) ?? 0,
        scoreExplanation,
        scanSummary: report?.summary ?? null,
        scannedAt: report?.createdAt ?? latestCheckBySite.get(siteId)?.createdAt ?? null,
        topIssues,
        scanOverview,
      });
    }

    return summaries;
  }

  async listChecks(organizationId: string, userId: string, siteId?: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    return this.prisma.monitorHealthCheck.findMany({
      where: {
        monitorSite: { organizationId, ...(siteId ? { id: siteId } : {}) },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        monitorSite: { select: { name: true, url: true } },
        landingPage: { select: { url: true } },
        screenshots: { take: 1, select: { id: true, path: true } },
      },
    });
  }

  async listAuditResults(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);

    const checks = await this.prisma.monitorHealthCheck.findMany({
      where: { monitorSite: { organizationId } },
      orderBy: { createdAt: 'desc' },
      take: 80,
      include: {
        monitorSite: { select: { id: true, name: true, url: true } },
        landingPage: { select: { url: true } },
        screenshots: { take: 1, select: { id: true, path: true } },
      },
    });

    const latestByUrl = new Map<string, (typeof checks)[number]>();
    for (const check of checks) {
      const pageUrl = check.landingPage?.url ?? check.monitorSite.url;
      const key = pageUrl.replace(/\/+$/, '') || pageUrl;
      if (!latestByUrl.has(key)) latestByUrl.set(key, check);
    }

    const runs = [...latestByUrl.values()].map((check) => {
      const payload = (check.checks as {
        auditResults?: unknown[];
        auditSummary?: Record<string, number>;
      } | null) ?? {};
      const pageUrl = check.landingPage?.url ?? check.monitorSite.url;

      return {
        checkId: check.id,
        siteId: check.monitorSite.id,
        siteName: check.monitorSite.name,
        url: pageUrl,
        status: check.status,
        score: payload.auditSummary?.score ?? null,
        summary: payload.auditSummary ?? null,
        results: payload.auditResults ?? [],
        checkedAt: check.createdAt,
        duration: check.duration,
        httpCode: check.httpCode,
        hasScreenshot: check.screenshots.length > 0,
      };
    });

    const aggregate = runs.reduce(
      (acc, run) => {
        const s = run.summary as { success?: number; warning?: number; critical?: number; skipped?: number; total?: number } | null;
        if (!s) return acc;
        acc.success += s.success ?? 0;
        acc.warning += s.warning ?? 0;
        acc.critical += s.critical ?? 0;
        acc.skipped += s.skipped ?? 0;
        acc.total += s.total ?? 0;
        return acc;
      },
      { success: 0, warning: 0, critical: 0, skipped: 0, total: 0 },
    );

    return { runs, aggregate, generatedAt: new Date().toISOString() };
  }

  async listAlerts(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);

    const since = new Date(Date.now() - 30 * 86400000);

    const [active, resolved] = await Promise.all([
      this.prisma.monitorAlert.findMany({
        where: { monitorSite: { organizationId }, isActive: true },
        orderBy: [{ severity: 'asc' }, { updatedAt: 'desc' }],
        include: { monitorSite: { select: { name: true, url: true } } },
      }),
      this.prisma.monitorAlert.findMany({
        where: {
          monitorSite: { organizationId },
          isActive: false,
          resolvedAt: { gte: since },
        },
        orderBy: { resolvedAt: 'desc' },
        take: 30,
        include: { monitorSite: { select: { name: true, url: true } } },
      }),
    ]);

    const rank = (severity: string) => (severity === 'CRITICAL' ? 0 : 1);
    active.sort((a, b) => rank(a.severity) - rank(b.severity) || b.updatedAt.getTime() - a.updatedAt.getTime());

    return { active, resolved };
  }

  async listScanReports(organizationId: string, userId: string, siteId?: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    return this.prisma.monitorScanReport.findMany({
      where: {
        monitorSite: { organizationId, ...(siteId ? { id: siteId } : {}) },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { monitorSite: { select: { name: true, url: true } } },
    });
  }

  async resolveAlert(organizationId: string, alertId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const alert = await this.prisma.monitorAlert.findFirst({
      where: { id: alertId, monitorSite: { organizationId } },
    });
    if (!alert) throw new NotFoundException('Uyarı bulunamadı');

    return this.prisma.monitorAlert.update({
      where: { id: alertId },
      data: {
        isActive: false,
        resolvedAt: new Date(),
        resolvedSource: 'MANUAL',
        resolutionMessage: 'Manuel olarak çözüldü işaretlendi.',
      },
    });
  }

  async listTags(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);

    const snapshots = await this.prisma.monitorTagSnapshot.findMany({
      where: { monitorSite: { organizationId } },
      orderBy: { createdAt: 'desc' },
      take: 500,
      include: {
        monitorSite: { select: { name: true, url: true } },
        landingPage: { select: { url: true } },
      },
    });

    const latestByHostname = new Map<
      string,
      (typeof snapshots)[number] & { hostname: string; canonicalUrl: string }
    >();

    for (const snapshot of snapshots) {
      const rawUrl = snapshot.landingPage?.url ?? snapshot.monitorSite.url;
      const hostname = this.hostnameFromMonitorUrl(rawUrl);
      if (latestByHostname.has(hostname)) continue;
      latestByHostname.set(hostname, {
        ...snapshot,
        hostname,
        canonicalUrl: `https://${hostname}/`,
      });
    }

    return [...latestByHostname.values()].sort((a, b) => a.hostname.localeCompare(b.hostname));
  }

  async listConversions(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);

    const checks = await this.prisma.monitorHealthCheck.findMany({
      where: { monitorSite: { organizationId } },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        monitorSite: {
          select: { id: true, name: true, url: true, ga4AccountId: true },
        },
        landingPage: { select: { url: true } },
      },
    });

    return checks.map((check) => {
      const flags = (check.checks as Record<string, boolean> | null) ?? {};
      const adsConversionPresent = Boolean(flags.adsConversionPresent);
      const conversionRequestSent = Boolean(flags.conversionRequestSent);
      const ga4EventSent = Boolean(flags.ga4EventSent);
      const enhancedConversion = Boolean(flags.enhancedConversion);
      const playwrightRan = Boolean(flags.playwright);

      return {
        id: check.id,
        monitorSiteId: check.monitorSiteId,
        monitorSite: check.monitorSite,
        landingPage: check.landingPage,
        status: check.status,
        createdAt: check.createdAt,
        userMessage: check.userMessage,
        issueCode: check.issueCode,
        adsConversionPresent,
        conversionRequestSent,
        ga4EventSent,
        enhancedConversion,
        playwrightRan,
        healthy:
          adsConversionPresent &&
          conversionRequestSent &&
          enhancedConversion &&
          check.status === 'SUCCESS',
      };
    });
  }

  async finalizePlaywrightCheck(healthCheckId: string) {
    return this.healthCheck.finalizePlaywrightCheck(healthCheckId);
  }

  async getCharts(organizationId: string, userId: string, period: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);

    const days = period === '24h' ? 1 : period === '7d' ? 7 : 30;
    const since = new Date(Date.now() - days * 86400000);
    const bucketMs = period === '24h' ? 3600000 : 86400000;

    const history = await this.prisma.monitorHealthHistory.findMany({
      where: { monitorSite: { organizationId }, createdAt: { gte: since } },
      orderBy: { createdAt: 'asc' },
      select: { score: true, createdAt: true },
    });

    const buckets = new Map<number, number[]>();
    for (const row of history) {
      const ts = new Date(row.createdAt).getTime();
      const key = Math.floor(ts / bucketMs) * bucketMs;
      const bucket = buckets.get(key) ?? [];
      bucket.push(row.score);
      buckets.set(key, bucket);
    }

    const points = [...buckets.entries()]
      .sort(([a], [b]) => a - b)
      .map(([key, scores]) => ({
        score: Math.round(scores.reduce((sum, value) => sum + value, 0) / scores.length),
        createdAt: new Date(key).toISOString(),
      }));

    return { period, points };
  }

  async discover(organizationId: string, siteId: string, userId: string) {
    const site = await this.getSite(organizationId, siteId, userId);
    const discovered = await this.discovery.discoverLandingPages(
      organizationId,
      site.url,
      site.connectedAccountId,
    );
    const pages = await this.landingPageService.syncLandingPages(siteId, discovered.urls);
    return { ...discovered, pages };
  }

  async listLandingSummary(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);

    const sites = await this.prisma.monitorSite.findMany({
      where: { organizationId },
      select: { id: true, url: true, connectedAccountId: true },
      orderBy: { createdAt: 'asc' },
    });

    if (sites.length > 0) {
      const primarySite =
        sites.find((s) => /www\./i.test(s.url)) ??
        sites.find((s) => {
          try {
            return !/^(adv|ads|lp|landing)\./i.test(new URL(s.url).hostname);
          } catch {
            return true;
          }
        }) ??
        sites[0];

      const discovered = await this.discovery.discoverLandingPages(
        organizationId,
        primarySite.url,
        primarySite.connectedAccountId,
      );

      for (const site of sites) {
        await this.landingPageService.syncLandingPages(site.id, discovered.urls);
      }
    }

    const summary = await this.landingPageService.summarizeOrganizationLandings(organizationId);
    return { pages: summary, refreshedAt: new Date().toISOString() };
  }

  async listAdsAccounts(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    return this.discovery.listAdsAccounts(organizationId);
  }

  async listGa4Accounts(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    return this.discovery.listGa4Accounts(organizationId);
  }

  async runAllActiveSites() {
    const sites = await this.siteRepository.findActiveSites();
    for (const site of sites) {
      if (this.monitorQueue) {
        await this.monitorQueue.add(MONITOR_JOB.RUN_SITE, {
          monitorSiteId: site.id,
          organizationId: site.organizationId,
        });
      } else {
        await this.healthCheck.runSiteCheck(site.id);
      }
    }
    return { processed: sites.length };
  }

  async testNotification(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const inApp = await this.monitorNotification.sendTest(organizationId, userId);
    const telegram = await this.monitorTelegram.sendTestMessage(organizationId);
    return { inApp, telegram };
  }

  async getTelegramConfig(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    return this.monitorTelegram.getOrganizationConfig(organizationId);
  }

  async updateTelegramConfig(
    organizationId: string,
    userId: string,
    data: { chatId?: string; enabled?: boolean },
  ) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const existing = await this.prisma.monitorTelegramConfig.findUnique({
      where: { organizationId },
    });

    if (!existing && !data.chatId?.trim()) {
      throw new BadRequestException('Telegram grup chat ID gerekli');
    }

    const config = await this.prisma.monitorTelegramConfig.upsert({
      where: { organizationId },
      create: {
        organizationId,
        chatId: data.chatId?.trim() ?? '',
        enabled: data.enabled ?? true,
      },
      update: {
        ...(data.chatId !== undefined ? { chatId: data.chatId.trim() } : {}),
        ...(data.enabled !== undefined ? { enabled: data.enabled } : {}),
      },
    });

    return {
      enabled: config.enabled,
      chatId: config.chatId,
      configured: await this.monitorTelegram.isEnabledForOrganization(organizationId),
    };
  }

  async testTelegram(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    return this.monitorTelegram.sendTestMessage(organizationId);
  }

  getScreenshot(organizationId: string, userId: string, checkId: string) {
    return this.organizationAccess.verifyAccess(organizationId, userId).then(() =>
      this.healthCheck.getScreenshotFile(organizationId, checkId),
    );
  }

  async getTagComparison(organizationId: string, userId: string, siteId?: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);

    const snapshots = await this.prisma.monitorTagSnapshot.findMany({
      where: {
        monitorSite: { organizationId, ...(siteId ? { id: siteId } : {}) },
      },
      orderBy: { createdAt: 'desc' },
      take: 500,
      include: {
        landingPage: { select: { url: true } },
        monitorSite: { select: { id: true, url: true } },
      },
    });

    if (snapshots.length === 0) return [];

    const byHostname = new Map<string, typeof snapshots>();
    for (const snapshot of snapshots) {
      const rawUrl = snapshot.landingPage?.url ?? snapshot.monitorSite.url;
      const hostname = this.hostnameFromMonitorUrl(rawUrl);
      const bucket = byHostname.get(hostname) ?? [];
      if (bucket.length < 2) bucket.push(snapshot);
      byHostname.set(hostname, bucket);
    }

    const comparisons = [];
    for (const [hostname, hostSnapshots] of [...byHostname.entries()].sort((a, b) =>
      a[0].localeCompare(b[0]),
    )) {
      const [current, previous] = hostSnapshots;
      const landingPageUrl = `https://${hostname}/`;
      const sameTimestamp =
        previous &&
        new Date(current.createdAt).getTime() === new Date(previous.createdAt).getTime();

      comparisons.push({
        siteId: current.monitorSiteId,
        siteName: hostname,
        landingPageUrl,
        current: {
          hasGtm: current.hasGtm,
          hasGa4: current.hasGa4,
          hasAdsConversion: current.hasAdsConversion,
          consentMode: current.consentMode,
          enhancedConversion: current.enhancedConversion,
          createdAt: current.createdAt,
        },
        previous: previous
          ? {
              hasGtm: previous.hasGtm,
              hasGa4: previous.hasGa4,
              hasAdsConversion: previous.hasAdsConversion,
              consentMode: previous.consentMode,
              enhancedConversion: previous.enhancedConversion,
              createdAt: previous.createdAt,
            }
          : null,
        changes:
          previous && !sameTimestamp
            ? {
                gtm: current.hasGtm !== previous.hasGtm,
                ga4: current.hasGa4 !== previous.hasGa4,
                adsConversion: current.hasAdsConversion !== previous.hasAdsConversion,
                consent: current.consentMode !== previous.consentMode,
                enhanced: current.enhancedConversion !== previous.enhancedConversion,
              }
            : null,
        needsAnotherScan: !previous || sameTimestamp,
      });
    }

    return comparisons;
  }

  private hostnameFromMonitorUrl(url: string): string {
    try {
      return new URL(url).hostname;
    } catch {
      return url.replace(/^https?:\/\//, '').split('/')[0] || url;
    }
  }
}
