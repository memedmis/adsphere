import { Injectable, Logger } from '@nestjs/common';
import { IntegrationProvider } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';

const AD_SUBDOMAIN_PREFIXES = ['adv', 'ads', 'lp', 'landing'] as const;
const DEFAULT_SITEMAP_PATHS = ['/sitemap.xml', '/sitemap_index.xml', '/page-sitemap.xml', '/post-sitemap.xml'];
const MAX_SITEMAP_URLS_PER_FILE = 500;
const MAX_LANDING_URLS = 50;

const EXCLUDED_PATH_PREFIXES = [
  '/wp-admin',
  '/wp-json',
  '/feed',
  '/category/',
  '/tag/',
  '/author/',
  '/xmlrpc',
  '/wp-includes',
  '/wp-content/uploads',
];

const LANDING_PATH_HINTS =
  /landing|\/lp[\-/]|hizmet|service|kampanya|campaign|promo|offer|quote|randevu|booking|reklam|fiyat|pricing/i;

export interface LandingDiscoveryResult {
  urls: string[];
  source: 'manual' | 'google_ads' | 'combined';
  adSubdomains: string[];
  adsKeywordUrls: string[];
  sitemapUrlsFound: number;
  sitemapReachable: string[];
  byHost?: Record<string, number>;
}

@Injectable()
export class MonitorDiscoveryService {
  private readonly logger = new Logger(MonitorDiscoveryService.name);

  constructor(private readonly prisma: PrismaService) {}

  async discoverLandingPages(
    organizationId: string,
    siteUrl: string,
    connectedAccountId?: string | null,
  ): Promise<LandingDiscoveryResult> {
    let siteHost: string;
    let rootDomain: string;
    try {
      const parsed = new URL(siteUrl);
      siteHost = parsed.hostname.replace(/^www\./, '');
      rootDomain = this.extractRootDomain(parsed.hostname);
    } catch {
      return {
        urls: [siteUrl],
        source: 'manual',
        adSubdomains: [],
        adsKeywordUrls: [],
        sitemapUrlsFound: 0,
        sitemapReachable: [],
      };
    }

    const adsKeywordUrls = await this.fetchAdsKeywordLandingPages(organizationId, siteHost, rootDomain, connectedAccountId);
    const adSubdomains = await this.fetchAdSubdomainLandingPages(rootDomain);

    const liveOrigins = await this.resolveLiveOrigins(siteUrl, rootDomain, adSubdomains);
    const sitemapResult = await this.fetchAllSitemapUrls(liveOrigins, rootDomain);

    const adPathnames = new Set<string>();
    for (const url of sitemapResult.urls) {
      try {
        if (this.isAdSubdomainHost(new URL(url).hostname, rootDomain)) {
          adPathnames.add(this.normalizePathname(new URL(url).pathname));
        }
      } catch {
        /* skip */
      }
    }

    const fromSitemap: string[] = [];
    for (const url of sitemapResult.urls) {
      if (!this.shouldIncludeDiscoveredUrl(url, rootDomain, siteHost, adPathnames)) continue;
      fromSitemap.push(url);
    }

    const prioritized = [
      ...fromSitemap,
      ...adsKeywordUrls,
      ...adSubdomains,
      siteUrl,
      ...liveOrigins.map((origin) => `${origin}/`),
    ];

    const unique = this.prioritizeAndCap(
      [...new Set(prioritized.map((url) => this.normalizeUrl(url)).filter(Boolean))],
      rootDomain,
    );

    const byHost: Record<string, number> = {};
    for (const url of unique) {
      try {
        const host = new URL(url).hostname;
        byHost[host] = (byHost[host] ?? 0) + 1;
      } catch {
        /* skip */
      }
    }

    const source =
      adSubdomains.length > 0 || adsKeywordUrls.length > 0 || sitemapResult.urls.length > 0 ? 'combined' : 'manual';

    this.logger.log(
      `Landing discovery ${rootDomain}: ${unique.length} URL (${Object.entries(byHost).map(([h, n]) => `${h}:${n}`).join(', ')})`,
    );

    return {
      urls: unique,
      source,
      adSubdomains,
      adsKeywordUrls,
      sitemapUrlsFound: sitemapResult.urls.length,
      sitemapReachable: sitemapResult.reachable,
      byHost,
    };
  }

  private normalizeUrl(url: string): string {
    try {
      const parsed = new URL(url.trim());
      parsed.hash = '';
      if (parsed.pathname !== '/' && parsed.pathname.endsWith('/')) {
        parsed.pathname = parsed.pathname.replace(/\/+$/, '');
      }
      return parsed.toString();
    } catch {
      return '';
    }
  }

  private normalizePathname(pathname: string): string {
    const p = pathname || '/';
    if (p !== '/' && p.endsWith('/')) return p.replace(/\/+$/, '');
    return p;
  }

  private extractRootDomain(hostname: string): string {
    const host = hostname.replace(/^www\./, '');
    const parts = host.split('.');
    if (parts.length <= 2) return host;
    return parts.slice(-2).join('.');
  }

  private isAdSubdomainHost(hostname: string, rootDomain: string): boolean {
    const host = hostname.replace(/^www\./, '');
    return AD_SUBDOMAIN_PREFIXES.some((prefix) => host === `${prefix}.${rootDomain}`);
  }

  private isExcludedPath(pathname: string): boolean {
    const p = (pathname || '/').toLowerCase();
    if (EXCLUDED_PATH_PREFIXES.some((ex) => p.startsWith(ex))) return true;
    if (/\.(xml|pdf|jpg|jpeg|png|gif|webp|css|js|ico|svg|woff|woff2)$/i.test(p)) return true;
    return false;
  }

  private isOnDomain(hostname: string, rootDomain: string): boolean {
    const host = hostname.replace(/^www\./, '');
    return host === rootDomain || host.endsWith(`.${rootDomain}`);
  }

  private isLandingPath(pathname: string): boolean {
    const p = this.normalizePathname(pathname);
    if (p === '/') return true;
    return LANDING_PATH_HINTS.test(p);
  }

  private shouldIncludeDiscoveredUrl(
    url: string,
    rootDomain: string,
    siteHost: string,
    adPathnames: Set<string>,
  ): boolean {
    try {
      const parsed = new URL(url);
      if (this.isExcludedPath(parsed.pathname)) return false;

      if (this.isAdSubdomainHost(parsed.hostname, rootDomain)) {
        return true;
      }

      if (!this.hostMatchesSite(url, siteHost, rootDomain)) return false;

      const path = this.normalizePathname(parsed.pathname);
      if (path === '/') return true;
      if (adPathnames.has(path)) return true;
      if (this.isLandingPath(path)) return true;

      return false;
    } catch {
      return false;
    }
  }

  private prioritizeAndCap(urls: string[], rootDomain: string): string[] {
    const score = (url: string): number => {
      try {
        const parsed = new URL(url);
        const path = this.normalizePathname(parsed.pathname);
        let s = 0;
        if (this.isAdSubdomainHost(parsed.hostname, rootDomain)) s += 100;
        if (path !== '/') s += 50;
        if (this.isLandingPath(path)) s += 25;
        if (parsed.hostname.startsWith('www.')) s += 5;
        return s;
      } catch {
        return 0;
      }
    };

    const sorted = [...urls].sort((a, b) => score(b) - score(a));
    const seen = new Set<string>();
    const out: string[] = [];
    for (const url of sorted) {
      const key = url.replace(/\/+$/, '') || url;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(url);
      if (out.length >= MAX_LANDING_URLS) break;
    }
    return out;
  }

  private hostMatchesSite(url: string, siteHost: string, rootDomain: string): boolean {
    try {
      const host = new URL(url).hostname.replace(/^www\./, '');
      return (
        host === siteHost ||
        host.endsWith(`.${siteHost}`) ||
        siteHost.endsWith(`.${host}`) ||
        host === rootDomain ||
        host.endsWith(`.${rootDomain}`) ||
        host === `www.${rootDomain}`
      );
    } catch {
      return false;
    }
  }

  private async resolveLiveOrigins(siteUrl: string, rootDomain: string, adSubdomains: string[]): Promise<string[]> {
    const candidates = [
      new URL(siteUrl).origin,
      `https://www.${rootDomain}`,
      `https://${rootDomain}`,
      ...AD_SUBDOMAIN_PREFIXES.map((prefix) => `https://${prefix}.${rootDomain}`),
      ...adSubdomains.map((url) => {
        try {
          return new URL(url).origin;
        } catch {
          return '';
        }
      }),
    ];

    const unique = [...new Set(candidates.filter(Boolean))];
    const live: string[] = [];

    await Promise.all(
      unique.map(async (origin) => {
        try {
          const res = await fetch(origin, {
            method: 'HEAD',
            signal: AbortSignal.timeout(8000),
            redirect: 'follow',
          });
          if (res.status >= 200 && res.status < 500) live.push(origin);
        } catch {
          /* offline */
        }
      }),
    );

    return [...new Set(live)].sort();
  }

  private async fetchAdsKeywordLandingPages(
    organizationId: string,
    siteHost: string,
    rootDomain: string,
    connectedAccountId?: string | null,
  ): Promise<string[]> {
    const accounts = await this.prisma.connectedAccount.findMany({
      where: {
        organizationId,
        provider: IntegrationProvider.GOOGLE_ADS,
        ...(connectedAccountId ? { id: connectedAccountId } : {}),
      },
      select: { id: true },
    });

    if (accounts.length === 0) return [];

    const keywords = await this.prisma.googleAdsKeyword.findMany({
      where: {
        connectedAccountId: { in: accounts.map((a) => a.id) },
        landingPageUrl: { not: null },
      },
      select: { landingPageUrl: true },
      distinct: ['landingPageUrl'],
      take: 100,
    });

    return keywords
      .map((k) => k.landingPageUrl)
      .filter((url): url is string => {
        if (!url) return false;
        return this.hostMatchesSite(url, siteHost, rootDomain);
      })
      .map((url) => this.normalizeUrl(url))
      .filter(Boolean)
      .slice(0, 20);
  }

  private async fetchAdSubdomainLandingPages(rootDomain: string): Promise<string[]> {
    const candidates = AD_SUBDOMAIN_PREFIXES.map((prefix) => `https://${prefix}.${rootDomain}/`);
    const live: string[] = [];

    await Promise.all(
      candidates.map(async (url) => {
        try {
          const res = await fetch(url, {
            method: 'HEAD',
            signal: AbortSignal.timeout(8000),
            redirect: 'follow',
          });
          if (res.status >= 200 && res.status < 400) live.push(url);
        } catch {
          /* ignore */
        }
      }),
    );

    return live;
  }

  private async fetchAllSitemapUrls(origins: string[], rootDomain: string) {
    const reachable: string[] = [];
    const allUrls = new Set<string>();

    for (const origin of origins) {
      const robotsSitemaps = await this.readRobotsSitemaps(origin);
      const targets = [...new Set([...robotsSitemaps, ...DEFAULT_SITEMAP_PATHS.map((path) => `${origin}${path}`)])];

      for (const sitemapUrl of targets) {
        try {
          const collected = await this.readSitemapRecursive(sitemapUrl, reachable, 0);
          for (const loc of collected) {
            try {
              if (!this.isOnDomain(new URL(loc).hostname, rootDomain)) continue;
            } catch {
              continue;
            }
            allUrls.add(this.normalizeUrl(loc));
          }
        } catch (err) {
          this.logger.debug(`Sitemap read failed (${sitemapUrl}): ${err instanceof Error ? err.message : err}`);
        }
      }
    }

    return { urls: [...allUrls], reachable, totalFound: allUrls.size };
  }

  private async readSitemapRecursive(sitemapUrl: string, reachable: string[], depth: number): Promise<string[]> {
    if (depth > 2) return [];
    try {
      const res = await fetch(sitemapUrl, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) return [];
      reachable.push(sitemapUrl);
      const xml = await res.text();
      const locs = this.extractLocUrls(xml);

      const nestedSitemaps = locs.filter((loc) => /\.xml(\?|$)/i.test(loc));
      const pageUrls = locs.filter((loc) => !/\.xml(\?|$)/i.test(loc));

      const nested: string[] = [];
      for (const nestedUrl of nestedSitemaps.slice(0, 10)) {
        nested.push(...(await this.readSitemapRecursive(nestedUrl, reachable, depth + 1)));
      }

      return [...pageUrls, ...nested].slice(0, MAX_SITEMAP_URLS_PER_FILE);
    } catch {
      return [];
    }
  }

  private async readRobotsSitemaps(origin: string): Promise<string[]> {
    try {
      const res = await fetch(`${origin}/robots.txt`, { signal: AbortSignal.timeout(5000) });
      if (!res.ok) return [];
      const text = await res.text();
      return text
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => /^sitemap:/i.test(line))
        .map((line) => line.replace(/^sitemap:\s*/i, '').trim())
        .filter(Boolean);
    } catch {
      return [];
    }
  }

  private extractLocUrls(xml: string): string[] {
    return [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/gi)].map((match) => match[1].trim());
  }

  async listAdsAccounts(organizationId: string) {
    const accounts = await this.prisma.connectedAccount.findMany({
      where: { organizationId, provider: IntegrationProvider.GOOGLE_ADS },
      select: {
        id: true,
        accountName: true,
        externalAccountId: true,
        status: true,
        lastSyncAt: true,
        metadata: true,
      },
    });

    return accounts.filter((account) => {
      const metadata = account.metadata as { type?: string } | null;
      return !metadata?.type || metadata.type === 'ads_account';
    });
  }

  async listGa4Accounts(organizationId: string) {
    return this.prisma.connectedAccount.findMany({
      where: { organizationId, provider: IntegrationProvider.GA4 },
      select: {
        id: true,
        accountName: true,
        externalAccountId: true,
        status: true,
        lastSyncAt: true,
      },
    });
  }
}
