import { Injectable } from '@nestjs/common';

export interface PageAnalysis {
  html: string;
  httpCode: number;
  loadTimeMs: number;
  finalUrl: string;
  redirectCount: number;
  networkErrors: string[];
  hasGtag: boolean;
  hasGTM: boolean;
  hasGA4: boolean;
  hasAdsConversion: boolean;
  consentModeDetected: boolean;
  enhancedConversionDetected: boolean;
  sslValid: boolean;
  robotsBlocked: boolean;
  robotsFullSiteBlocked: boolean;
  robotsTxtUrl?: string;
  robotsTxtSnippet?: string;
}

@Injectable()
export class TagValidationService {
  private isPathBlockedByRobots(robotsTxt: string, pathname: string): boolean {
    const normalizedPath = pathname || '/';
    const lines = robotsTxt
      .split('\n')
      .map((line) => line.replace(/#.*$/, '').trim())
      .filter(Boolean);

    const rules: Array<{ type: 'allow' | 'disallow'; path: string }> = [];
    let inWildcardAgent = false;

    for (const line of lines) {
      const colonIndex = line.indexOf(':');
      if (colonIndex === -1) continue;

      const directive = line.slice(0, colonIndex).trim().toLowerCase();
      const value = line.slice(colonIndex + 1).trim();

      if (directive === 'user-agent') {
        inWildcardAgent = value === '*';
        continue;
      }

      if (!inWildcardAgent) continue;

      if (directive === 'allow') {
        rules.push({ type: 'allow', path: value });
      } else if (directive === 'disallow') {
        rules.push({ type: 'disallow', path: value });
      }
    }

    let bestMatch: { type: 'allow' | 'disallow'; length: number } | null = null;

    for (const rule of rules) {
      if (!this.robotsRuleMatches(rule.path, normalizedPath)) continue;

      const length = rule.path.length || 1;
      if (!bestMatch || length > bestMatch.length) {
        bestMatch = { type: rule.type, length };
      }
    }

    return bestMatch?.type === 'disallow';
  }

  private robotsRuleMatches(rule: string, pathname: string): boolean {
    if (rule === '' || rule === '/') return true;
    return pathname.startsWith(rule);
  }

  private isFullSiteBlockedByRobots(robotsTxt: string): boolean {
    const lines = robotsTxt
      .split('\n')
      .map((line) => line.replace(/#.*$/, '').trim())
      .filter(Boolean);

    let inWildcardAgent = false;
    for (const line of lines) {
      const colonIndex = line.indexOf(':');
      if (colonIndex === -1) continue;
      const directive = line.slice(0, colonIndex).trim().toLowerCase();
      const value = line.slice(colonIndex + 1).trim();
      if (directive === 'user-agent') {
        inWildcardAgent = value === '*';
        continue;
      }
      if (inWildcardAgent && directive === 'disallow' && (value === '/' || value === '')) {
        return true;
      }
    }
    return false;
  }

  private async checkRobots(url: string): Promise<{
    blocked: boolean;
    fullSite: boolean;
    robotsTxtUrl: string;
    robotsTxtSnippet?: string;
  }> {
    try {
      const parsed = new URL(url);
      const robotsTxtUrl = `${parsed.origin}/robots.txt`;
      const res = await fetch(robotsTxtUrl, { signal: AbortSignal.timeout(5000) });
      if (!res.ok) return { blocked: false, fullSite: false, robotsTxtUrl };
      const text = await res.text();
      const fullSite = this.isFullSiteBlockedByRobots(text);
      const snippet = text
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 12)
        .join('\n');
      return {
        blocked: fullSite || this.isPathBlockedByRobots(text, parsed.pathname),
        fullSite,
        robotsTxtUrl,
        robotsTxtSnippet: snippet.slice(0, 600),
      };
    } catch {
      const parsed = new URL(url);
      return { blocked: false, fullSite: false, robotsTxtUrl: `${parsed.origin}/robots.txt` };
    }
  }

  async analyzePage(url: string): Promise<PageAnalysis> {
    const start = Date.now();
    const networkErrors: string[] = [];
    let httpCode = 0;
    let html = '';
    let finalUrl = url;
    let redirectCount = 0;
    const sslValid = url.startsWith('https://');

    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(15000),
        headers: { 'User-Agent': 'AdSphere-Monitor/1.0 Health Check' },
        redirect: 'follow',
      });
      httpCode = res.status;
      html = await res.text();
      finalUrl = res.url;
      redirectCount = res.redirected ? 1 : 0;
    } catch (err) {
      networkErrors.push(err instanceof Error ? err.message : 'Bağlantı hatası');
    }

    const robots = await this.checkRobots(url);

    return {
      html,
      httpCode,
      loadTimeMs: Date.now() - start,
      finalUrl,
      redirectCount,
      networkErrors,
      hasGtag: /googletagmanager\.com\/gtag|gtag\s*\(/i.test(html),
      hasGTM: /googletagmanager\.com\/gtm\.js|GTM-[A-Z0-9]+|data-lazy-src="[^"]*googletagmanager\.com/i.test(html),
      hasGA4: /G-[A-Z0-9]+|gtag\s*\(\s*['"]config['"]\s*,\s*['"]G-/i.test(html),
      hasAdsConversion:
        /googleads\.g\.doubleclick\.net|gtag\s*\(\s*['"]event['"]\s*,\s*['"]conversion|AW-[0-9]+|gtag\/js\?id=AW-|gtag\/js\?id=GT-/i.test(
          html,
        ),
      consentModeDetected: /gtag\s*\(\s*['"]consent['"]|google_consent_mode|Cookiebot|onAccept|cookie-consent/i.test(html),
      enhancedConversionDetected: /enhanced_conversion|enhanced_conversions|user_data/i.test(html),
      sslValid,
      robotsBlocked: robots.blocked,
      robotsFullSiteBlocked: robots.fullSite,
      robotsTxtUrl: robots.robotsTxtUrl,
      robotsTxtSnippet: robots.robotsTxtSnippet,
    };
  }
}
