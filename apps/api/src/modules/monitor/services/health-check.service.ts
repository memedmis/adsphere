import { Injectable, Logger, NotFoundException, Optional, Inject, StreamableFile } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { MonitorCheckStatus, MonitorCheckType, MonitorHealthLevel, IntegrationProvider } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { TagValidationService } from './tag-validation.service';
import { ConsentService } from './consent.service';
import { PlaywrightService } from './playwright.service';
import { ScreenshotService } from './screenshot.service';
import { MonitorNotificationService } from './monitor-notification.service';
import { MonitorAlertSyncService, ScanFinding } from './monitor-alert-sync.service';
import { getSmartIssue, pickPrimaryIssue, formatCheckUserMessage } from './issue-catalog';
import { buildAlertEvidence, buildEvidenceFromHealthCheck } from './issue-evidence';
import { calculateHealthScore, scoreToHealthLevel } from './health-score.calculator';
import { MONITOR_QUEUE, MONITOR_JOB } from '../monitor.constants';
import { filterUrlsForSite, urlMatchesSiteHost } from '../utils/monitor-url.utils';
import {
  auditResultsFromHealthCheck,
  buildScanOverview,
  mergeAuditResults,
} from './scan-overview.builder';
import type { CheckerResult } from '../checkers/types';
import { PageContextBuilder } from '../checkers/page-context.builder';
import { CheckerRunnerService } from '../checkers/checker-runner.service';
import { findingsFromAuditResults, legacyIssueCodesFromAudit, primaryLegacyIssueForUrl } from '../checkers/audit-legacy-map';

const LOAD_TIME_THRESHOLD_MS = 4000;
const USE_EXTERNAL_WORKER = process.env.MONITOR_WORKER_ENABLED === 'true';

export interface CheckRunResult {
  checkId: string;
  status: MonitorCheckStatus;
  issueCodes: string[];
  score: number;
}

@Injectable()
export class HealthCheckService {
  private readonly logger = new Logger(HealthCheckService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tagValidation: TagValidationService,
    private readonly consent: ConsentService,
    private readonly playwright: PlaywrightService,
    private readonly screenshot: ScreenshotService,
    private readonly monitorNotification: MonitorNotificationService,
    private readonly alertSync: MonitorAlertSyncService,
    private readonly pageContextBuilder: PageContextBuilder,
    private readonly checkerRunner: CheckerRunnerService,
    @Optional() @InjectQueue(MONITOR_QUEUE) private readonly monitorQueue?: Queue,
  ) {}

  async runCheckForUrl(
    monitorSiteId: string,
    url: string,
    landingPageId?: string,
    checkType: MonitorCheckType = MonitorCheckType.FULL,
    options?: { skipAlertSync?: boolean },
  ): Promise<CheckRunResult & { findings: ScanFinding[]; auditResults?: CheckerResult[] }> {
    const start = Date.now();
    const site = await this.prisma.monitorSite.findUniqueOrThrow({
      where: { id: monitorSiteId },
      select: { organizationId: true, connectedAccountId: true },
    });

    const page = await this.pageContextBuilder.build({
      url,
      organizationId: site.organizationId,
      monitorSiteId,
      connectedAccountId: site.connectedAccountId,
    });

    const errors: string[] = [...page.networkErrors];
    const warnings: string[] = [];

    const pw =
      checkType === MonitorCheckType.FULL || checkType === MonitorCheckType.CONVERSION
        ? await this.playwright.runConversionTest(url)
        : null;

    if (pw) {
      page.playwright = {
        jsErrorCount: pw.jsErrors.length,
        consoleErrorCount: pw.consoleErrors.length,
        conversionRequestSent: pw.conversionRequestSent,
        ga4EventSent: pw.ga4EventSent,
        cls: pw.cls,
      };
      if (pw.conversionRequestSent) page.parsed.hasAdsConversion = true;
    }

    const adsConnected =
      (await this.prisma.connectedAccount.count({
        where: {
          organizationId: site.organizationId,
          provider: IntegrationProvider.GOOGLE_ADS,
          ...(site.connectedAccountId ? { id: site.connectedAccountId } : {}),
        },
      })) > 0;

    const auditFinal = await this.checkerRunner.runAll({
      url,
      organizationId: site.organizationId,
      monitorSiteId,
      landingPageId,
      adsAccountConnected: adsConnected,
      page,
    });

    const auditResults = auditFinal.results;
    const issueCodes = legacyIssueCodesFromAudit(auditResults);
    const hostname = this.extractHostname(url);

    for (const r of auditResults.filter((x) => x.severity === 'CRITICAL')) {
      errors.push(`${r.title}: ${r.foundValue ?? r.description}`);
    }
    for (const r of auditResults.filter((x) => x.severity === 'WARNING')) {
      warnings.push(`${r.title}: ${r.foundValue ?? r.description}`);
    }

    const primaryIssue = primaryLegacyIssueForUrl(auditResults, url);
    const smartIssue = primaryIssue ? getSmartIssue(primaryIssue) : null;
    const health = { score: auditFinal.summary.score, breakdown: {} as Record<string, number> };

    let status: MonitorCheckStatus =
      auditFinal.summary.critical > 0
        ? MonitorCheckStatus.ERROR
        : auditFinal.summary.warning > 0
          ? MonitorCheckStatus.WARNING
          : MonitorCheckStatus.SUCCESS;

    const legacyChecks: Record<string, boolean> = {
      pageLoads: page.httpCode >= 200 && page.httpCode < 400,
      sslValid: page.sslValid,
      not404: page.httpCode !== 404,
      not500: page.httpCode < 500 && page.httpCode !== 0,
      noRedirectError: page.redirectChain.length <= 3,
      robotsOk: !page.robots.fullSiteBlocked && !page.robots.pathBlocked,
      gtmLoaded: page.parsed.hasGTM,
      ga4Present: page.parsed.hasGA4,
      adsConversionPresent: page.parsed.hasAdsConversion,
      consentModeWorking: page.parsed.hasConsentMode,
      enhancedConversion: page.parsed.hasEnhancedConversion,
      loadTimeNormal: page.loadTimeMs < LOAD_TIME_THRESHOLD_MS,
    };

    const check = await this.prisma.monitorHealthCheck.create({
      data: {
        monitorSiteId,
        landingPageId: landingPageId ?? null,
        checkType,
        status,
        duration: Date.now() - start,
        httpCode: page.httpCode || null,
        loadTimeMs: page.loadTimeMs,
        issueCode: primaryIssue ?? null,
        userMessage:
          smartIssue?.userMessage
            ? formatCheckUserMessage(primaryIssue!, hostname)
            : status === MonitorCheckStatus.SUCCESS
              ? `${auditFinal.summary.success}/${auditFinal.summary.total} kontrol başarılı.`
              : (errors[0] ?? warnings[0] ?? 'Kontrol tamamlandı.'),
        suggestion: smartIssue?.suggestion ?? auditResults.find((r) => r.recommendation)?.recommendation ?? null,
        errors,
        warnings,
        checks: {
          ...legacyChecks,
          issueCodes: [...new Set(issueCodes)],
          auditResults: auditResults as unknown as object[],
          auditSummary: auditFinal.summary as unknown as object,
          scanMeta: {
            robotsTxtUrl: page.robots.url,
            robotsTxtSnippet: page.robots.snippet,
            hasGTM: page.parsed.hasGTM,
            hasGA4: page.parsed.hasGA4,
            hasAdsConversion: page.parsed.hasAdsConversion,
            consentModeDetected: page.parsed.hasConsentMode,
            finalUrl: page.finalUrl,
          },
          pageSpeed: page.pageSpeed ?? null,
          playwright: Boolean(pw),
          conversionRequestSent: pw?.conversionRequestSent ?? false,
          ga4EventSent: pw?.ga4EventSent ?? false,
        },
      },
    });

    if (pw?.screenshotPath) {
      const filename = await this.screenshot.saveFromPath(pw.screenshotPath, check.id);
      await this.prisma.monitorScreenshot.create({ data: { healthCheckId: check.id, path: filename } });
    }

    await this.prisma.monitorTagSnapshot.create({
      data: {
        monitorSiteId,
        landingPageId: landingPageId ?? null,
        hasGtm: page.parsed.hasGTM,
        hasGa4: page.parsed.hasGA4,
        hasAdsConversion: page.parsed.hasAdsConversion,
        consentMode: page.parsed.hasConsentMode,
        enhancedConversion: page.parsed.hasEnhancedConversion,
        raw: { finalUrl: page.finalUrl, httpCode: page.httpCode },
      },
    });

    if (landingPageId) {
      await this.prisma.monitorLandingPage.update({
        where: { id: landingPageId },
        data: {
          status: scoreToHealthLevel(health.score) as MonitorHealthLevel,
          lastCheckedAt: new Date(),
        },
      });
    }

    const findings = findingsFromAuditResults(auditResults, url);

    if (!options?.skipAlertSync && findings.length > 0) {
      await this.alertSync.syncScanAlerts(monitorSiteId, findings);
    }

    return {
      checkId: check.id,
      status,
      issueCodes: [...new Set(issueCodes)],
      score: health.score,
      findings,
      auditResults,
    };
  }

  private pageAnalysisFromContext(page: import('../checkers/types').PageContext) {
    return {
      html: page.html,
      httpCode: page.httpCode,
      loadTimeMs: page.loadTimeMs,
      finalUrl: page.finalUrl,
      redirectCount: page.redirectChain.length,
      networkErrors: page.networkErrors,
      hasGtag: page.parsed.hasGtag,
      hasGTM: page.parsed.hasGTM,
      hasGA4: page.parsed.hasGA4,
      hasAdsConversion: page.parsed.hasAdsConversion,
      consentModeDetected: page.parsed.hasConsentMode,
      enhancedConversionDetected: page.parsed.hasEnhancedConversion,
      sslValid: page.sslValid,
      robotsBlocked: page.robots.fullSiteBlocked || page.robots.pathBlocked,
      robotsFullSiteBlocked: page.robots.fullSiteBlocked,
      robotsTxtUrl: page.robots.url,
      robotsTxtSnippet: page.robots.snippet,
    };
  }

  async applyPlaywrightResults(
    healthCheckId: string,
    monitorSiteId: string,
    url: string,
    landingPageId: string | undefined,
    issueCodes: string[],
    errors: string[],
    warnings: string[],
    checks: Record<string, boolean>,
  ) {
    const pw = await this.playwright.runConversionTest(url, healthCheckId);
    const playwrightInfraError = pw.errors.some((e) =>
      /Executable doesn't exist|playwright install|browserType\.launch/i.test(e),
    );

    if (playwrightInfraError) {
      warnings.push(
        'Tarayıcı testi atlandı (Playwright tarayıcısı kurulu değil). Sonuç yalnızca HTML taramasına dayanır.',
      );
    }

    for (const code of pw.issueCodes) {
      if (code === 'PAGE_DOWN' && checks.pageLoads) continue;
      if (playwrightInfraError && (code === 'PAGE_DOWN' || code === 'CONVERSION_REQUEST_FAILED')) continue;
      if (!issueCodes.includes(code)) issueCodes.push(code);
    }

    if (!playwrightInfraError) {
      errors.push(...pw.errors.filter((e) => !/Executable doesn't exist|playwright install/i.test(e)));
      warnings.push(...pw.warnings);
      if (pw.conversionRequestSent) checks.adsConversionPresent = true;
      if (
        checks.gtmLoaded &&
        !pw.conversionRequestSent &&
        !issueCodes.includes('ADS_CONVERSION_MISSING') &&
        !issueCodes.includes('CONVERSION_REQUEST_FAILED')
      ) {
        warnings.push('GTM yüklü ancak dönüşüm ağ isteği gözlemlenemedi.');
        issueCodes.push('CONVERSION_REQUEST_FAILED');
      }
    }

    if (pw.screenshotPath) {
      const filename = await this.screenshot.saveFromPath(pw.screenshotPath, healthCheckId);
      await this.prisma.monitorScreenshot.create({
        data: { healthCheckId, path: filename },
      });
    }

    await this.prisma.monitorHealthCheck.update({
      where: { id: healthCheckId },
      data: {
        checks: {
          ...checks,
          playwright: true,
          conversionRequestSent: pw.conversionRequestSent,
          ga4EventSent: pw.ga4EventSent,
          issueCodes: [...new Set(issueCodes)],
        },
      },
    });
  }

  async runSiteCheck(monitorSiteId: string): Promise<{ score: number; checksRun: number; reportId: string; issueCount: number }> {
    const site = await this.prisma.monitorSite.findUniqueOrThrow({
      where: { id: monitorSiteId },
      include: { landingPages: true },
    });

    const urls =
      site.landingPages.length > 0
        ? site.landingPages
            .filter((lp) => urlMatchesSiteHost(site.url, lp.url))
            .map((lp) => ({ url: lp.url, id: lp.id }))
        : [{ url: site.url, id: undefined as string | undefined }];

    const hostScoped =
      urls.length > 0 ? urls : filterUrlsForSite(site.url, [site.url]).map((url) => ({ url, id: undefined as string | undefined }));

    const seen = new Set<string>();
    const deduped = hostScoped.filter((entry) => {
      const key = entry.url.replace(/\/+$/, '') || entry.url;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const scores: number[] = [];
    const allFindings: ScanFinding[] = [];
    const auditSets: CheckerResult[][] = [];
    for (const entry of deduped) {
      const result = await this.runCheckForUrl(monitorSiteId, entry.url, entry.id, MonitorCheckType.FULL, {
        skipAlertSync: true,
      });
      scores.push(result.score);
      allFindings.push(...result.findings);
      if (result.auditResults?.length) auditSets.push(result.auditResults);
    }

    const mergedAudit = mergeAuditResults(auditSets);
    const scanOverview = buildScanOverview(mergedAudit, site.url);

    const avgScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 100;
    const level = scoreToHealthLevel(avgScore);
    const mergedIssues = [...new Set(allFindings.map((f) => f.issueCode))];
    const health = calculateHealthScore({ issueCodes: mergedIssues });

    const report = await this.alertSync.createScanReport(
      monitorSiteId,
      avgScore,
      deduped.length,
      allFindings,
      scanOverview,
    );
    await this.alertSync.syncScanAlerts(monitorSiteId, allFindings, report.id);

    await this.prisma.monitorSite.update({
      where: { id: monitorSiteId },
      data: {
        healthScore: avgScore,
        status: level as MonitorHealthLevel,
        lastCheckedAt: new Date(),
      },
    });

    await this.prisma.monitorHealthHistory.create({
      data: {
        monitorSiteId,
        score: avgScore,
        breakdown: health.breakdown as unknown as Record<string, number>,
      },
    });

    return { score: avgScore, checksRun: deduped.length, reportId: report.id, issueCount: allFindings.length };
  }

  async runOrganizationLandingChecks(organizationId: string): Promise<{
    urlsChecked: number;
    avgScore: number;
    issueCount: number;
  }> {
    const sites = await this.prisma.monitorSite.findMany({
      where: { organizationId },
      include: { landingPages: true },
    });

    if (sites.length === 0) return { urlsChecked: 0, avgScore: 100, issueCount: 0 };

    const urlToSite = new Map<string, { siteId: string; landingPageId?: string }>();

    for (const site of sites) {
      const entries =
        site.landingPages.length > 0
          ? site.landingPages.map((lp) => ({ url: lp.url, id: lp.id }))
          : [{ url: site.url, id: undefined as string | undefined }];

      for (const entry of entries) {
        const key = entry.url.replace(/\/+$/, '') || entry.url;
        if (urlToSite.has(key)) continue;

        let bestSite = site;
        try {
          const urlHost = new URL(entry.url).hostname.replace(/^www\./, '');
          const matched = sites.find((s) => {
            try {
              const siteHost = new URL(s.url).hostname.replace(/^www\./, '');
              return urlHost === siteHost || urlHost.endsWith(`.${siteHost}`) || siteHost.endsWith(urlHost);
            } catch {
              return false;
            }
          });
          if (matched) bestSite = matched;
        } catch {
          /* use default site */
        }

        urlToSite.set(key, {
          siteId: bestSite.id,
          landingPageId: entry.id,
        });
      }
    }

    const scores: number[] = [];
    let issueCount = 0;
    const findingsBySite = new Map<string, ScanFinding[]>();
    const urlCountBySite = new Map<string, number>();
    const scoresBySite = new Map<string, number[]>();
    const auditBySite = new Map<string, CheckerResult[][]>();

    for (const [url, meta] of urlToSite) {
      const result = await this.runCheckForUrl(meta.siteId, url, meta.landingPageId, MonitorCheckType.FULL, {
        skipAlertSync: true,
      });
      scores.push(result.score);
      issueCount += result.findings.length;

      if (!findingsBySite.has(meta.siteId)) findingsBySite.set(meta.siteId, []);
      findingsBySite.get(meta.siteId)!.push(...result.findings);
      urlCountBySite.set(meta.siteId, (urlCountBySite.get(meta.siteId) ?? 0) + 1);
      if (!scoresBySite.has(meta.siteId)) scoresBySite.set(meta.siteId, []);
      scoresBySite.get(meta.siteId)!.push(result.score);
      if (result.auditResults?.length) {
        const bucket = auditBySite.get(meta.siteId) ?? [];
        bucket.push(result.auditResults);
        auditBySite.set(meta.siteId, bucket);
      }
    }

    const avgScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 100;

    for (const site of sites) {
      const siteFindings = findingsBySite.get(site.id) ?? [];
      const siteUrlCount = urlCountBySite.get(site.id) ?? 0;
      const siteScores = scoresBySite.get(site.id) ?? [];
      const siteAvg =
        siteScores.length > 0 ? Math.round(siteScores.reduce((a, b) => a + b, 0) / siteScores.length) : 100;

      if (siteUrlCount > 0) {
        const siteAudit = mergeAuditResults(auditBySite.get(site.id) ?? []);
        const scanOverview = buildScanOverview(siteAudit, site.url);
        const report = await this.alertSync.createScanReport(
          site.id,
          siteAvg,
          siteUrlCount,
          siteFindings,
          scanOverview,
        );
        await this.alertSync.syncScanAlerts(site.id, siteFindings, report.id);
      }

      await this.refreshSiteHealth(site.id);
    }

    await this.alertSync.consolidateOrganizationAlerts(organizationId);

    return { urlsChecked: urlToSite.size, avgScore, issueCount };
  }

  async getScreenshotFile(organizationId: string, checkId: string) {
    const check = await this.prisma.monitorHealthCheck.findFirst({
      where: { id: checkId, monitorSite: { organizationId } },
      include: { screenshots: true },
    });
    if (!check?.screenshots[0]) throw new NotFoundException('Screenshot bulunamadı');
    const filePath = this.screenshot.resolveFilePath(check.screenshots[0].path);
    if (!filePath) throw new NotFoundException('Screenshot dosyası bulunamadı');
    const fs = await import('fs');
    const stream = fs.createReadStream(filePath);
    return new StreamableFile(stream, { type: 'image/png', disposition: `inline; filename="${check.screenshots[0].path}"` });
  }

  async runPlaywrightJob(data: { monitorSiteId: string; url: string; healthCheckId: string; landingPageId?: string }) {
    const check = await this.prisma.monitorHealthCheck.findUniqueOrThrow({
      where: { id: data.healthCheckId },
    });
    const errors = Array.isArray(check.errors) ? (check.errors as string[]) : [];
    const warnings = Array.isArray(check.warnings) ? (check.warnings as string[]) : [];
    const checks = (check.checks as Record<string, boolean>) ?? {};
    const issueCodes: string[] = check.issueCode ? [check.issueCode] : [];

    await this.applyPlaywrightResults(
      data.healthCheckId,
      data.monitorSiteId,
      data.url,
      data.landingPageId,
      issueCodes,
      errors,
      warnings,
      checks,
    );

    const merged = [...new Set(issueCodes)];
    const status =
      errors.length > 0
        ? MonitorCheckStatus.ERROR
        : merged.length > 0
          ? MonitorCheckStatus.WARNING
          : MonitorCheckStatus.SUCCESS;
    const top = pickPrimaryIssue(merged);
    const topIssue = top ? getSmartIssue(top) : null;
    const hostname = this.extractHostname(data.url);

    await this.prisma.monitorHealthCheck.update({
      where: { id: data.healthCheckId },
      data: {
        status,
        issueCode: top ?? null,
        userMessage: topIssue ? formatCheckUserMessage(top, hostname) : check.userMessage,
        suggestion: topIssue?.suggestion ?? check.suggestion,
        errors,
        warnings,
        checks,
      },
    });

    await this.resyncAlertsFromLatestChecks(data.monitorSiteId);
    await this.refreshSiteHealth(data.monitorSiteId);
    return { healthCheckId: data.healthCheckId, issueCodes: merged };
  }

  async finalizePlaywrightCheck(healthCheckId: string) {
    const check = await this.prisma.monitorHealthCheck.findUnique({
      where: { id: healthCheckId },
      include: { monitorSite: { select: { id: true } } },
    });
    if (!check?.monitorSite) {
      throw new NotFoundException('Kontrol kaydı bulunamadı');
    }

    const flags = (check.checks as Record<string, boolean> | null) ?? {};
    const issueCodes = check.issueCode ? [check.issueCode] : [];
    const health = calculateHealthScore({ checks: flags, issueCodes: [...new Set(issueCodes)] });

    if (check.landingPageId) {
      await this.prisma.monitorLandingPage.update({
        where: { id: check.landingPageId },
        data: {
          status: scoreToHealthLevel(health.score) as MonitorHealthLevel,
          lastCheckedAt: new Date(),
        },
      });
    }

    await this.resyncAlertsFromLatestChecks(check.monitorSiteId);
    await this.refreshSiteHealth(check.monitorSiteId);

    return { healthCheckId, monitorSiteId: check.monitorSiteId, score: health.score };
  }

  async recalculateOrganizationScores(organizationId: string) {
    const sites = await this.prisma.monitorSite.findMany({
      where: { organizationId },
      select: { id: true },
    });
    for (const site of sites) {
      await this.refreshSiteHealth(site.id, { recordHistory: false });
    }
  }

  async refreshSiteHealth(monitorSiteId: string, options?: { recordHistory?: boolean }) {
    const recordHistory = options?.recordHistory !== false;
    const site = await this.prisma.monitorSite.findUnique({
      where: { id: monitorSiteId },
      include: { landingPages: { select: { id: true, url: true } } },
    });
    if (!site) return;

    const hostLandings = site.landingPages.filter((lp) => urlMatchesSiteHost(site.url, lp.url));
    const scores: number[] = [];

    for (const landingPage of hostLandings) {
      const latest = await this.prisma.monitorHealthCheck.findFirst({
        where: { landingPageId: landingPage.id },
        orderBy: { createdAt: 'desc' },
      });
      if (latest) {
        scores.push(this.scoreFromCheck(latest));
      }
    }

    if (scores.length === 0) {
      const latest = await this.prisma.monitorHealthCheck.findFirst({
        where: { monitorSiteId, landingPageId: null },
        orderBy: { createdAt: 'desc' },
      });
      if (latest) scores.push(this.scoreFromCheck(latest));
    }

    if (scores.length === 0) return;

    const avgScore = Math.round(scores.reduce((sum, value) => sum + value, 0) / scores.length);
    const level = scoreToHealthLevel(avgScore);

    const activeCritical = await this.prisma.monitorAlert.count({
      where: { monitorSiteId, isActive: true, severity: 'CRITICAL' },
    });
    const adjustedScore =
      activeCritical > 0 ? Math.min(avgScore, Math.max(0, 100 - activeCritical * 12)) : avgScore;
    const finalLevel = scoreToHealthLevel(adjustedScore);

    await this.prisma.monitorSite.update({
      where: { id: monitorSiteId },
      data: {
        healthScore: adjustedScore,
        status: finalLevel as MonitorHealthLevel,
        lastCheckedAt: new Date(),
        monitoringActive: true,
      },
    });

    const latestChecks = await this.prisma.monitorHealthCheck.findMany({
      where: {
        monitorSiteId,
        OR: [
          { landingPageId: { in: hostLandings.map((lp) => lp.id) } },
          ...(hostLandings.length === 0 ? [{ landingPageId: null }] : []),
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: Math.max(hostLandings.length, 1),
    });
    const issueCodes = latestChecks
      .map((item) => item.issueCode)
      .filter((code): code is string => Boolean(code));
    const health = calculateHealthScore({ issueCodes: [...new Set(issueCodes)] });

    if (recordHistory) {
      await this.prisma.monitorHealthHistory.create({
        data: {
          monitorSiteId,
          score: avgScore,
          breakdown: health.breakdown as unknown as Record<string, number>,
        },
      });
    }
  }

  private scoreFromCheck(check: {
    checks: unknown;
    issueCode: string | null;
  }) {
    const payload = check.checks as {
      auditSummary?: { score?: number; critical?: number; warning?: number };
      issueCodes?: string[];
    } | null;
    const summary = payload?.auditSummary;
    if (summary && (summary.critical != null || summary.warning != null)) {
      return Math.max(
        0,
        Math.min(
          100,
          Math.round(100 - (summary.critical ?? 0) * 5 - (summary.warning ?? 0) * 1.2),
        ),
      );
    }
    if (summary?.score != null) return summary.score;
    const flags = (check.checks as Record<string, boolean> | null) ?? {};
    const issueCodes = payload?.issueCodes?.length ? payload.issueCodes : check.issueCode ? [check.issueCode] : [];
    return calculateHealthScore({ checks: flags, issueCodes }).score;
  }

  private issueCodesFromCheckFlags(flags: Record<string, boolean>, robotsFullSite = false): string[] {
    const codes: string[] = [];
    if (!flags.pageLoads) codes.push('PAGE_DOWN');
    if (!flags.sslValid) codes.push('SSL_INVALID');
    if (flags.not404 === false) codes.push('HTTP_404');
    if (flags.not500 === false) codes.push('HTTP_500');
    if (flags.noRedirectError === false) codes.push('REDIRECT_ERROR');
    if (flags.robotsOk === false) codes.push(robotsFullSite ? 'ROBOTS_FULL_SITE_BLOCKED' : 'ROBOTS_BLOCKED');
    if (flags.gtmLoaded === false) codes.push('GTM_MISSING');
    if (flags.ga4Present === false) codes.push('GA4_MISSING');
    if (flags.adsConversionPresent === false) codes.push('ADS_CONVERSION_MISSING');
    if (flags.consentModeWorking === false) codes.push('CONSENT_MODE_OFF');
    if (flags.enhancedConversion === false) codes.push('ENHANCED_CONVERSION_MISSING');
    if (flags.loadTimeNormal === false) codes.push('SLOW_PAGE');
    if (flags.conversionRequestSent === false && flags.playwright) codes.push('CONVERSION_REQUEST_FAILED');
    return codes;
  }

  private async resyncAlertsFromLatestChecks(monitorSiteId: string) {
    const site = await this.prisma.monitorSite.findUnique({
      where: { id: monitorSiteId },
      include: { landingPages: true },
    });
    if (!site) return;

    const urlEntries =
      site.landingPages.length > 0
        ? site.landingPages.map((lp) => ({ id: lp.id, url: lp.url }))
        : [{ id: null as string | null, url: site.url }];

    const recentChecks = await this.prisma.monitorHealthCheck.findMany({
      where: { monitorSiteId },
      orderBy: { createdAt: 'desc' },
      take: 500,
      include: { landingPage: { select: { url: true } } },
    });

    const latestByUrl = new Map<string, (typeof recentChecks)[number]>();
    for (const check of recentChecks) {
      const url = check.landingPage?.url ?? site.url;
      const key = url.replace(/\/+$/, '') || url;
      if (!latestByUrl.has(key)) latestByUrl.set(key, check);
    }

    const findings: ScanFinding[] = [];
    for (const target of urlEntries) {
      const key = target.url.replace(/\/+$/, '') || target.url;
      const latest = latestByUrl.get(key);
      if (!latest) continue;

      const auditResults = (latest.checks as { auditResults?: CheckerResult[] } | null)?.auditResults;
      if (auditResults?.length) {
        findings.push(...findingsFromAuditResults(auditResults, target.url));
        continue;
      }

      const flags = (latest.checks as Record<string, boolean> | null) ?? {};
      const storedCodes = (latest.checks as { issueCodes?: string[] } | null)?.issueCodes;
      let codes = storedCodes?.length ? storedCodes : this.issueCodesFromCheckFlags(flags);
      codes = codes.filter((code) => !(code === 'PAGE_DOWN' && flags.pageLoads));

      for (const issueCode of codes) {
        let evidence = buildEvidenceFromHealthCheck(issueCode, target.url, latest);
        if (
          (issueCode === 'ROBOTS_FULL_SITE_BLOCKED' ||
            issueCode === 'ROBOTS_ADS_FULL_SITE_BLOCKED' ||
            issueCode === 'ROBOTS_ADV_FULL_SITE_BLOCKED' ||
            issueCode === 'ROBOTS_SUBDOMAIN_FULL_SITE_BLOCKED' ||
            issueCode === 'ROBOTS_BLOCKED') &&
          !evidence.items.some((item) => item.kind === 'code')
        ) {
          evidence = await this.enrichRobotsEvidence(evidence, target.url);
        }
        findings.push({
          issueCode,
          landingPageUrl: target.url,
          evidence,
        });
      }
    }

    await this.alertSync.syncScanAlerts(monitorSiteId, findings);
  }

  private async enrichRobotsEvidence(evidence: import('./issue-evidence').AlertEvidence, url: string) {
    try {
      const origin = new URL(url).origin;
      const robotsTxtUrl = `${origin}/robots.txt`;
      const res = await fetch(robotsTxtUrl, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) return evidence;
      const text = await res.text();
      const snippet = text
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 12)
        .join('\n')
        .slice(0, 600);
      const items = evidence.items.filter((item) => item.label !== 'robots.txt içeriği (kanıt)');
      items.push({
        label: 'robots.txt içeriği (kanıt)',
        value: snippet,
        kind: 'code',
      });
      if (!items.some((item) => item.label === 'robots.txt adresi')) {
        items.splice(3, 0, { label: 'robots.txt adresi', value: robotsTxtUrl, kind: 'url' });
      }
      return { ...evidence, items };
    } catch {
      return evidence;
    }
  }

  async reconcileOrganizationAlerts(organizationId: string) {
    const sites = await this.prisma.monitorSite.findMany({
      where: { organizationId },
      select: { id: true },
    });
    for (const site of sites) {
      await this.resyncAlertsFromLatestChecks(site.id);
    }
    await this.alertSync.consolidateOrganizationAlerts(organizationId);
  }

  private extractHostname(url: string): string {
    try {
      return new URL(url).hostname;
    } catch {
      return '';
    }
  }

  private pickRepresentativeUrlsByOrigin(urls: { url: string; id?: string }[]) {
    const byOrigin = new Map<string, { url: string; id?: string }>();
    for (const entry of urls) {
      try {
        const origin = new URL(entry.url).origin;
        const existing = byOrigin.get(origin);
        if (!existing) {
          byOrigin.set(origin, entry);
          continue;
        }
        const pathLen = new URL(entry.url).pathname.replace(/\/+$/, '').length || 0;
        const existingLen = new URL(existing.url).pathname.replace(/\/+$/, '').length || 0;
        if (pathLen < existingLen) byOrigin.set(origin, entry);
      } catch {
        byOrigin.set(entry.url, entry);
      }
    }
    return [...byOrigin.values()];
  }
}
