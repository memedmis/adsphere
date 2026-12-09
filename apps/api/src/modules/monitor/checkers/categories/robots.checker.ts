import { createChecker } from '../base/create-checker';
import type { MonitorChecker } from '../types';

function robotsCheckersForHost(
  prefix: string,
  hostLabel: string,
  robots: import('../types').RobotsAnalysis,
): MonitorChecker[] {
  return [
    createChecker({
      id: `${prefix}.robots.exists`,
      category: 'robots',
      title: `${hostLabel} — robots.txt Var mı`,
      description: 'robots.txt erişilebilir olmalı.',
      run(ctx) {
        const r = prefix === 'main' ? ctx.page.robots : ctx.page.adSubdomainRobots[prefix.replace('ad.', '')];
        if (!r) return { severity: 'SKIPPED', foundValue: 'Alt alan yok', evidence: [] };
        return {
          severity: r.reachable ? 'SUCCESS' : 'WARNING',
          foundValue: r.reachable ? 'Var' : 'Yok veya erişilemiyor',
          expectedValue: '200 OK',
          evidence: [{ label: 'robots.txt URL', value: r.url, kind: 'url' }],
          recommendation: r.reachable ? undefined : 'robots.txt dosyasını kök dizine ekleyin.',
        };
      },
    }),
    createChecker({
      id: `${prefix}.robots.full_block`,
      category: 'robots',
      title: `${hostLabel} — Disallow: /`,
      description: 'Tüm site engellenmemeli.',
      run(ctx) {
        const r = prefix === 'main' ? ctx.page.robots : ctx.page.adSubdomainRobots[prefix.replace('ad.', '')];
        if (!r?.reachable) return { severity: 'SKIPPED', foundValue: '—', evidence: [] };
        return {
          severity: r.fullSiteBlocked ? 'CRITICAL' : 'SUCCESS',
          foundValue: r.fullSiteBlocked ? 'Disallow: /' : 'Tam engel yok',
          expectedValue: 'Tam engel yok',
          evidence: [
            { label: 'robots.txt', value: r.snippet?.slice(0, 400) ?? '—', kind: 'code' },
          ],
          recommendation: r.fullSiteBlocked
            ? 'Yoast/WordPress robots.txt ayarından Disallow: / satırını kaldırın.'
            : undefined,
        };
      },
    }),
    createChecker({
      id: `${prefix}.robots.adsbot`,
      category: 'robots',
      title: `${hostLabel} — AdsBot-Google`,
      description: 'Google Ads botu engellenmemeli.',
      run(ctx) {
        const r = prefix === 'main' ? ctx.page.robots : ctx.page.adSubdomainRobots[prefix.replace('ad.', '')];
        if (!r?.reachable) return { severity: 'SKIPPED', foundValue: '—', evidence: [] };
        const agent = r.agents.find((a) => a.agent === 'AdsBot-Google') ?? r.agents.find((a) => a.agent === '*');
        const blocked = Boolean(agent?.blocked);
        return {
          severity: blocked ? 'CRITICAL' : 'SUCCESS',
          foundValue: blocked ? 'Engelli' : 'Engelsiz',
          expectedValue: 'Engelsiz',
          evidence: (agent?.rules ?? []).map((rule) => ({ label: agent?.agent ?? '*', value: rule, kind: 'text' as const })),
          recommendation: blocked ? 'AdsBot-Google için Disallow kuralını kaldırın.' : undefined,
        };
      },
    }),
    createChecker({
      id: `${prefix}.robots.googlebot`,
      category: 'robots',
      title: `${hostLabel} — Googlebot`,
      description: 'Googlebot engellenmemeli.',
      run(ctx) {
        const r = prefix === 'main' ? ctx.page.robots : ctx.page.adSubdomainRobots[prefix.replace('ad.', '')];
        if (!r?.reachable) return { severity: 'SKIPPED', foundValue: '—', evidence: [] };
        const agent = r.agents.find((a) => a.agent === 'Googlebot') ?? r.agents.find((a) => a.agent === '*');
        const blocked = Boolean(agent?.blocked);
        return {
          severity: blocked ? 'WARNING' : 'SUCCESS',
          foundValue: blocked ? 'Engelli' : 'Engelsiz',
          expectedValue: 'Engelsiz',
          evidence: (agent?.rules ?? []).slice(0, 5).map((rule) => ({ label: 'Kural', value: rule, kind: 'text' as const })),
        };
      },
    }),
    createChecker({
      id: `${prefix}.robots.sitemap`,
      category: 'robots',
      title: `${hostLabel} — Sitemap Satırı`,
      description: 'robots.txt içinde Sitemap bildirimi olmalı.',
      run(ctx) {
        const r = prefix === 'main' ? ctx.page.robots : ctx.page.adSubdomainRobots[prefix.replace('ad.', '')];
        if (!r?.reachable) return { severity: 'SKIPPED', foundValue: '—', evidence: [] };
        return {
          severity: r.hasSitemap ? 'SUCCESS' : 'WARNING',
          foundValue: r.hasSitemap ? r.sitemapUrls.join(', ') : 'Yok',
          expectedValue: 'Sitemap: ...',
          evidence: r.sitemapUrls.map((u) => ({ label: 'Sitemap', value: u, kind: 'url' as const })),
          recommendation: r.hasSitemap ? undefined : 'robots.txt dosyasına Sitemap satırı ekleyin.',
        };
      },
    }),
    createChecker({
      id: `${prefix}.robots.syntax`,
      category: 'robots',
      title: `${hostLabel} — Syntax Hataları`,
      description: 'robots.txt geçerli syntax kullanmalı.',
      run(ctx) {
        const r = prefix === 'main' ? ctx.page.robots : ctx.page.adSubdomainRobots[prefix.replace('ad.', '')];
        if (!r?.reachable) return { severity: 'SKIPPED', foundValue: '—', evidence: [] };
        return {
          severity: r.syntaxErrors.length === 0 ? 'SUCCESS' : 'WARNING',
          foundValue: r.syntaxErrors.length ? `${r.syntaxErrors.length} hata` : 'Temiz',
          expectedValue: 'Syntax hatası yok',
          evidence: r.syntaxErrors.map((e) => ({ label: 'Hata', value: e, kind: 'text' as const })),
        };
      },
    }),
  ];
}

export const robotsCheckers: MonitorChecker[] = [
  ...robotsCheckersForHost('main', 'Ana site', {} as never),
  ...robotsCheckersForHost('ad.adv', 'adv.*', {} as never),
  ...robotsCheckersForHost('ad.ads', 'ads.*', {} as never),
  ...robotsCheckersForHost('ad.landing', 'landing.*', {} as never),
  ...robotsCheckersForHost('ad.lp', 'lp.*', {} as never),
];
