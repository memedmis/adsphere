import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type PageSpeedResult = {
  strategy: 'mobile' | 'desktop';
  performance: number;
  accessibility: number;
  bestPractices: number;
  seo: number;
  lcp?: string;
  cls?: string;
  tbt?: string;
  fetchedAt: string;
  reportUrl: string;
};

type CachedEntry = { expiresAt: number; data: PageSpeedResult };

export type PageSpeedSkipReason = 'disabled' | 'no_api_key' | 'non_home' | 'api_error';

@Injectable()
export class PageSpeedService {
  private readonly logger = new Logger(PageSpeedService.name);
  private readonly cache = new Map<string, CachedEntry>();

  constructor(private readonly config: ConfigService) {}

  isEnabled(): boolean {
    if (this.config.get<string>('MONITOR_PAGESPEED_ENABLED') === 'false') return false;
    return Boolean(this.apiKey());
  }

  shouldMeasureUrl(url: string): boolean {
    return this.getSkipReason(url) === null;
  }

  getSkipReason(url: string): PageSpeedSkipReason | null {
    if (this.config.get<string>('MONITOR_PAGESPEED_ENABLED') === 'false') return 'disabled';
    if (!this.apiKey()) return 'no_api_key';
    if (this.config.get<string>('MONITOR_PAGESPEED_ALL_URLS') === 'false') {
      try {
        const parsed = new URL(url);
        const path = parsed.pathname.replace(/\/+$/, '') || '/';
        if (path !== '/') return 'non_home';
      } catch {
        return 'non_home';
      }
    }
    return null;
  }

  async analyze(url: string): Promise<PageSpeedResult | null> {
    if (!this.isEnabled()) return null;

    const strategy = (this.config.get<string>('MONITOR_PAGESPEED_STRATEGY') ?? 'mobile') as
      | 'mobile'
      | 'desktop';
    const cacheKey = `${strategy}::${url.replace(/\/+$/, '')}`;
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) return cached.data;

    const apiKey = this.apiKey();
    if (!apiKey) return null;

    const endpoint = new URL('https://pagespeedonline.googleapis.com/pagespeedonline/v5/runPagespeed');
    endpoint.searchParams.set('url', url);
    endpoint.searchParams.set('key', apiKey);
    endpoint.searchParams.set('strategy', strategy);
    for (const category of ['performance', 'accessibility', 'best-practices', 'seo']) {
      endpoint.searchParams.append('category', category);
    }

    try {
      const res = await fetch(endpoint.toString(), {
        signal: AbortSignal.timeout(Number(this.config.get('MONITOR_PAGESPEED_TIMEOUT_MS') ?? 90000)),
        headers: { Accept: 'application/json' },
      });

      if (!res.ok) {
        const body = await res.text().catch(() => '');
        this.logger.warn(`PageSpeed API ${res.status} for ${url}: ${body.slice(0, 200)}`);
        return null;
      }

      const payload = (await res.json()) as {
        lighthouseResult?: {
          categories?: Record<string, { score?: number | null }>;
          audits?: Record<string, { displayValue?: string }>;
        };
      };

      const categories = payload.lighthouseResult?.categories ?? {};
      const audits = payload.lighthouseResult?.audits ?? {};
      const toScore = (key: string) => Math.round((categories[key]?.score ?? 0) * 100);

      const result: PageSpeedResult = {
        strategy,
        performance: toScore('performance'),
        accessibility: toScore('accessibility'),
        bestPractices: toScore('best-practices'),
        seo: toScore('seo'),
        lcp: audits['largest-contentful-paint']?.displayValue,
        cls: audits['cumulative-layout-shift']?.displayValue,
        tbt: audits['total-blocking-time']?.displayValue,
        fetchedAt: new Date().toISOString(),
        reportUrl: `https://pagespeed.web.dev/analysis?url=${encodeURIComponent(url)}&form_factor=${strategy}`,
      };

      const cacheHours = Number(this.config.get('MONITOR_PAGESPEED_CACHE_HOURS') ?? 6);
      this.cache.set(cacheKey, {
        data: result,
        expiresAt: Date.now() + cacheHours * 3600000,
      });

      return result;
    } catch (err) {
      this.logger.warn(
        `PageSpeed analyze failed for ${url}: ${err instanceof Error ? err.message : err}`,
      );
      return null;
    }
  }

  private apiKey(): string | undefined {
    return (
      this.config.get<string>('PAGESPEED_API_KEY') ??
      this.config.get<string>('GOOGLE_PAGESPEED_API_KEY') ??
      undefined
    )?.trim();
  }
}
