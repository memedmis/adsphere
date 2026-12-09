import { createChecker } from '../base/create-checker';
import type { MonitorChecker } from '../types';

const SITEMAP_PATHS = [
  { id: 'sitemap.xml', path: '/sitemap.xml' },
  { id: 'sitemap_index', path: '/sitemap_index.xml' },
  { id: 'page_sitemap', path: '/page-sitemap.xml' },
];

export const sitemapCheckers: MonitorChecker[] = SITEMAP_PATHS.map(({ id, path }) =>
  createChecker({
    id: `sitemap.${id}`,
    category: 'sitemap',
    title: `Sitemap — ${path}`,
    description: `${path} erişilebilir olmalı.`,
    run(ctx) {
      const probe = ctx.page.sitemapProbes.find((p) => p.path === path);
      if (!probe) return { severity: 'SKIPPED', foundValue: '—', evidence: [] };
      const ok = probe.reachable;
      return {
        severity: ok ? 'SUCCESS' : probe.httpCode === 404 ? 'WARNING' : 'WARNING',
        foundValue: probe.httpCode ? `HTTP ${probe.httpCode}` : 'Erişilemiyor',
        expectedValue: 'HTTP 200',
        evidence: [{ label: 'URL', value: probe.url, kind: 'url' }],
        recommendation: ok ? undefined : `${path} oluşturun veya Yoast/RankMath sitemap ayarını kontrol edin.`,
      };
    },
  }),
);
