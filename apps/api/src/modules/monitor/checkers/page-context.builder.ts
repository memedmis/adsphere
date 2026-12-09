import { Injectable } from '@nestjs/common';
import { IntegrationProvider } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import type { PageContext } from './types';
import { parseHtmlDocument } from './utils/html-parser';
import {
  analyzeRobots,
  checkWwwConsistency,
  detectInfiniteRedirect,
  detectPerformanceHints,
  fetchWithRedirectChain,
  inspectSsl,
  parseSecurityHeaders,
  probeAdSubdomainRobots,
  probeSitemaps,
} from './utils/http-utils';
import { PageSpeedService } from '../services/pagespeed.service';

@Injectable()
export class PageContextBuilder {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pageSpeed: PageSpeedService,
  ) {}

  async build(input: {
    url: string;
    organizationId: string;
    monitorSiteId: string;
    connectedAccountId?: string | null;
  }): Promise<PageContext> {
    const fetchResult = await fetchWithRedirectChain(input.url);
    const parsed = parseHtmlDocument(fetchResult.html);
    const ssl = await inspectSsl(fetchResult.finalUrl);
    const robots = await analyzeRobots(fetchResult.finalUrl);
    const adSubdomainRobots = await probeAdSubdomainRobots(input.url);
    const sitemapProbes = await probeSitemaps(input.url);
    const security = parseSecurityHeaders(fetchResult.headers, fetchResult.html);
    const performanceHints = detectPerformanceHints(fetchResult.html, fetchResult.headers);
    const wwwCheck = checkWwwConsistency(input.url, fetchResult.finalUrl);
    const adsAccountConnected = await this.hasAdsAccount(input.organizationId, input.connectedAccountId);
    const skipReason = this.pageSpeed.getSkipReason(fetchResult.finalUrl);
    let pageSpeed = null;
    let pageSpeedSkipReason: import('../services/pagespeed.service').PageSpeedSkipReason | undefined;
    if (skipReason) {
      pageSpeedSkipReason = skipReason;
    } else {
      pageSpeed = await this.pageSpeed.analyze(fetchResult.finalUrl);
      if (!pageSpeed) pageSpeedSkipReason = 'api_error';
    }

    return {
      url: input.url,
      finalUrl: fetchResult.finalUrl,
      html: fetchResult.html,
      httpCode: fetchResult.httpCode,
      headers: fetchResult.headers,
      redirectChain: fetchResult.redirectChain,
      loadTimeMs: fetchResult.loadTimeMs,
      ttfbMs: fetchResult.ttfbMs,
      sslValid: ssl.valid && fetchResult.finalUrl.startsWith('https://'),
      sslExpiresAt: ssl.expiresAt,
      sslIssuer: ssl.issuer,
      networkErrors: [
        ...fetchResult.networkErrors,
        ...(detectInfiniteRedirect(fetchResult.redirectChain) ? ['Sonsuz yönlendirme tespit edildi'] : []),
        ...(!wwwCheck.consistent ? [`www tutarsızlığı: ${wwwCheck.note}`] : []),
      ],
      robots,
      adSubdomainRobots,
      sitemapProbes,
      parsed,
      security,
      performanceHints,
      pageSpeed,
      pageSpeedSkipReason,
    };
  }

  private async hasAdsAccount(organizationId: string, connectedAccountId?: string | null): Promise<boolean> {
    const count = await this.prisma.connectedAccount.count({
      where: {
        organizationId,
        provider: IntegrationProvider.GOOGLE_ADS,
        ...(connectedAccountId ? { id: connectedAccountId } : {}),
      },
    });
    return count > 0;
  }
}
