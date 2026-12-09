import * as https from 'https';
import type { RedirectHop, RobotsAgentAnalysis, RobotsAnalysis, SecurityHeaders, SitemapProbe } from '../types';
import { extractRootDomain } from './html-parser';

const USER_AGENT = 'AdSphere-Monitor/2.0 Professional Audit';

export async function fetchWithRedirectChain(
  url: string,
  maxRedirects = 8,
): Promise<{
  finalUrl: string;
  httpCode: number;
  html: string;
  headers: Record<string, string>;
  redirectChain: RedirectHop[];
  ttfbMs: number;
  loadTimeMs: number;
  networkErrors: string[];
}> {
  const redirectChain: RedirectHop[] = [];
  let currentUrl = url;
  let html = '';
  let httpCode = 0;
  let headers: Record<string, string> = {};
  const start = Date.now();
  let ttfbMs = 0;
  const networkErrors: string[] = [];

  for (let i = 0; i <= maxRedirects; i++) {
    const hopStart = Date.now();
    try {
      const res = await fetch(currentUrl, {
        signal: AbortSignal.timeout(20000),
        headers: { 'User-Agent': USER_AGENT },
        redirect: 'manual',
      });
      if (!ttfbMs) ttfbMs = Date.now() - hopStart;
      httpCode = res.status;
      headers = Object.fromEntries(res.headers.entries());
      redirectChain.push({ url: currentUrl, status: res.status });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) break;
        currentUrl = new URL(location, currentUrl).toString();
        if (i === maxRedirects) networkErrors.push('Yönlendirme zinciri limiti aşıldı');
        continue;
      }

      html = await res.text();
      return {
        finalUrl: currentUrl,
        httpCode,
        html,
        headers,
        redirectChain,
        ttfbMs,
        loadTimeMs: Date.now() - start,
        networkErrors,
      };
    } catch (err) {
      networkErrors.push(err instanceof Error ? err.message : 'Bağlantı hatası');
      break;
    }
  }

  return {
    finalUrl: currentUrl,
    httpCode,
    html,
    headers,
    redirectChain,
    ttfbMs,
    loadTimeMs: Date.now() - start,
    networkErrors,
  };
}

export async function probeUrl(url: string, method: 'GET' | 'HEAD' = 'HEAD'): Promise<{ httpCode: number; reachable: boolean }> {
  try {
    const res = await fetch(url, {
      method,
      signal: AbortSignal.timeout(8000),
      headers: { 'User-Agent': USER_AGENT },
      redirect: 'follow',
    });
    return { httpCode: res.status, reachable: res.status >= 200 && res.status < 400 };
  } catch {
    return { httpCode: 0, reachable: false };
  }
}

function parseRobotsAgents(text: string, pathname: string): RobotsAgentAnalysis[] {
  const agents = ['*', 'AdsBot-Google', 'Googlebot'];
  return agents.map((agent) => {
    const rules: string[] = [];
    let inAgent = false;
    let fullSiteBlocked = false;
    let pathBlocked = false;

    for (const rawLine of text.split('\n')) {
      const line = rawLine.replace(/#.*$/, '').trim();
      if (!line) continue;
      const colon = line.indexOf(':');
      if (colon === -1) continue;
      const directive = line.slice(0, colon).trim().toLowerCase();
      const value = line.slice(colon + 1).trim();
      if (directive === 'user-agent') {
        inAgent = value === agent || (agent === '*' && value === '*');
        continue;
      }
      if (!inAgent) continue;
      if (directive === 'disallow') {
        rules.push(`Disallow: ${value}`);
        if (value === '/' || value === '') fullSiteBlocked = true;
        if (value && pathname.startsWith(value)) pathBlocked = true;
      }
      if (directive === 'allow') rules.push(`Allow: ${value}`);
    }

    return {
      agent,
      blocked: fullSiteBlocked || pathBlocked,
      fullSiteBlocked,
      rules: rules.slice(0, 8),
    };
  });
}

function detectRobotsSyntaxErrors(text: string): string[] {
  const errors: string[] = [];
  const allowed = new Set([
    'user-agent',
    'disallow',
    'allow',
    'sitemap',
    'crawl-delay',
    'host',
  ]);
  for (const line of text.split('\n')) {
    const trimmed = line.replace(/#.*$/, '').trim();
    if (!trimmed) continue;
    const colon = trimmed.indexOf(':');
    if (colon === -1) {
      errors.push(`Geçersiz satır: ${trimmed.slice(0, 80)}`);
      continue;
    }
    const directive = trimmed.slice(0, colon).trim().toLowerCase();
    if (!allowed.has(directive)) {
      errors.push(`Bilinmeyen direktif: ${directive}`);
    }
  }
  return errors.slice(0, 5);
}

export async function analyzeRobots(pageUrl: string): Promise<RobotsAnalysis> {
  let pathname = '/';
  let origin = pageUrl;
  try {
    const parsed = new URL(pageUrl);
    pathname = parsed.pathname || '/';
    origin = parsed.origin;
  } catch {
    return {
      url: `${pageUrl}/robots.txt`,
      reachable: false,
      syntaxErrors: [],
      hasSitemap: false,
      sitemapUrls: [],
      fullSiteBlocked: false,
      pathBlocked: false,
      agents: [],
    };
  }

  const robotsUrl = `${origin}/robots.txt`;
  try {
    const res = await fetch(robotsUrl, { signal: AbortSignal.timeout(8000), headers: { 'User-Agent': USER_AGENT } });
    if (!res.ok) {
      return {
        url: robotsUrl,
        reachable: false,
        httpCode: res.status,
        syntaxErrors: [],
        hasSitemap: false,
        sitemapUrls: [],
        fullSiteBlocked: false,
        pathBlocked: false,
        agents: [],
      };
    }
    const text = await res.text();
    const snippet = text.split('\n').slice(0, 15).join('\n');
    const sitemapUrls = [...text.matchAll(/^sitemap:\s*(.+)$/gim)].map((m) => m[1].trim());
    const agents = parseRobotsAgents(text, pathname);
    const wildcard = agents.find((a) => a.agent === '*');
    return {
      url: robotsUrl,
      reachable: true,
      httpCode: res.status,
      snippet,
      syntaxErrors: detectRobotsSyntaxErrors(text),
      hasSitemap: sitemapUrls.length > 0,
      sitemapUrls,
      fullSiteBlocked: Boolean(wildcard?.fullSiteBlocked),
      pathBlocked: Boolean(wildcard?.blocked && !wildcard.fullSiteBlocked),
      agents,
    };
  } catch {
    return {
      url: robotsUrl,
      reachable: false,
      syntaxErrors: [],
      hasSitemap: false,
      sitemapUrls: [],
      fullSiteBlocked: false,
      pathBlocked: false,
      agents: [],
    };
  }
}

export async function probeAdSubdomainRobots(siteUrl: string): Promise<Record<string, RobotsAnalysis>> {
  let rootDomain: string;
  try {
    rootDomain = extractRootDomain(new URL(siteUrl).hostname);
  } catch {
    return {};
  }

  const prefixes = ['adv', 'ads', 'landing', 'lp'];
  const out: Record<string, RobotsAnalysis> = {};
  await Promise.all(
    prefixes.map(async (prefix) => {
      const url = `https://${prefix}.${rootDomain}/`;
      const probe = await probeUrl(url);
      if (probe.reachable || probe.httpCode === 403) {
        out[prefix] = await analyzeRobots(url);
      }
    }),
  );
  return out;
}

export async function probeSitemaps(siteUrl: string): Promise<SitemapProbe[]> {
  let origin: string;
  try {
    origin = new URL(siteUrl).origin;
  } catch {
    return [];
  }

  const paths = ['/sitemap.xml', '/sitemap_index.xml', '/page-sitemap.xml', '/post-sitemap.xml'];
  const probes: SitemapProbe[] = [];
  await Promise.all(
    paths.map(async (path) => {
      const url = `${origin}${path}`;
      const res = await probeUrl(url, 'GET');
      probes.push({ path, url, httpCode: res.httpCode, reachable: res.reachable });
    }),
  );
  return probes;
}

export function parseSecurityHeaders(headers: Record<string, string>, html: string): SecurityHeaders {
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  return {
    hsts: lower['strict-transport-security'],
    csp: lower['content-security-policy'],
    referrerPolicy: lower['referrer-policy'],
    xFrameOptions: lower['x-frame-options'],
    xContentTypeOptions: lower['x-content-type-options'],
    permissionsPolicy: lower['permissions-policy'] ?? lower['feature-policy'],
    hasMixedContentHints: /http:\/\/[^"'\s]+/i.test(html) && /https:\/\//i.test(html),
  };
}

export function inspectSsl(url: string): Promise<{ valid: boolean; expiresAt?: string; issuer?: string }> {
  return new Promise((resolve) => {
    if (!url.startsWith('https://')) {
      resolve({ valid: false });
      return;
    }
    try {
      const parsed = new URL(url);
      const req = https.request(
        { hostname: parsed.hostname, port: 443, method: 'HEAD', rejectUnauthorized: true, timeout: 8000 },
        (res) => {
          const cert = (res.socket as unknown as { getPeerCertificate?: () => { valid_to?: string; issuer?: { O?: string } } })
            ?.getPeerCertificate?.();
          resolve({
            valid: true,
            expiresAt: cert?.valid_to,
            issuer: cert?.issuer?.O,
          });
        },
      );
      req.on('error', () => resolve({ valid: false }));
      req.on('timeout', () => {
        req.destroy();
        resolve({ valid: false });
      });
      req.end();
    } catch {
      resolve({ valid: false });
    }
  });
}

export function detectPerformanceHints(html: string, headers: Record<string, string>): {
  missingScripts: string[];
  missingStyles: string[];
  asset404Hints: string[];
  compressionHint?: string;
  cacheHint?: string;
} {
  const missingScripts = [...html.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)]
    .map((m) => m[1])
    .filter((src) => src.startsWith('//') || src.includes('undefined'))
    .slice(0, 5);
  const missingStyles = [...html.matchAll(/<link[^>]+rel=["']stylesheet["'][^>]+href=["']([^"']+)["']/gi)]
    .map((m) => m[1])
    .filter((href) => href.includes('undefined'))
    .slice(0, 5);
  const lowerHeaders = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  return {
    missingScripts,
    missingStyles,
    asset404Hints: [],
    compressionHint: lowerHeaders['content-encoding'],
    cacheHint: lowerHeaders['cache-control'],
  };
}

export function detectInfiniteRedirect(chain: RedirectHop[]): boolean {
  const urls = chain.map((h) => h.url);
  return new Set(urls).size !== urls.length;
}

export function checkWwwConsistency(url: string, finalUrl: string): { consistent: boolean; note: string } {
  try {
    const a = new URL(url).hostname.replace(/^www\./, '');
    const b = new URL(finalUrl).hostname.replace(/^www\./, '');
    if (a === b) return { consistent: true, note: 'www/non-www tutarlı' };
    return { consistent: false, note: `${url} → ${finalUrl}` };
  } catch {
    return { consistent: true, note: '—' };
  }
}
