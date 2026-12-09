import { createChecker } from '../base/create-checker';
import type { MonitorChecker } from '../types';

const LOAD_MS = 4000;
const TTFB_MS = 800;

export const httpCheckers: MonitorChecker[] = [
  createChecker({
    id: 'http.status',
    category: 'http',
    title: 'HTTP Durum Kodu',
    description: 'Sayfa geçerli bir HTTP yanıtı döndürmeli.',
    run(ctx) {
      const code = ctx.page.httpCode;
      const ok = code >= 200 && code < 400;
      return {
        severity: ok ? 'SUCCESS' : code === 404 ? 'CRITICAL' : code >= 500 ? 'CRITICAL' : 'WARNING',
        foundValue: String(code || 0),
        expectedValue: '200–399',
        evidence: [{ label: 'HTTP Status', value: String(code || 0), kind: 'text' }],
        recommendation: ok ? undefined : 'Sunucu yanıtını ve URL yönlendirmelerini kontrol edin.',
      };
    },
  }),
  createChecker({
    id: 'http.https',
    category: 'http',
    title: 'HTTPS Kullanımı',
    description: 'Landing page güvenli HTTPS protokolü kullanmalı.',
    run(ctx) {
      const ok = ctx.page.finalUrl.startsWith('https://');
      return {
        severity: ok ? 'SUCCESS' : 'CRITICAL',
        foundValue: ctx.page.finalUrl.split(':')[0],
        expectedValue: 'https',
        evidence: [{ label: 'Final URL', value: ctx.page.finalUrl, kind: 'url' }],
        recommendation: ok ? undefined : 'SSL sertifikası kurun ve HTTP→HTTPS yönlendirmesi ekleyin.',
      };
    },
  }),
  createChecker({
    id: 'http.ssl',
    category: 'http',
    title: 'SSL Sertifikası',
    description: 'SSL sertifikası geçerli olmalı.',
    run(ctx) {
      return {
        severity: ctx.page.sslValid ? 'SUCCESS' : 'CRITICAL',
        foundValue: ctx.page.sslValid ? 'Geçerli' : 'Geçersiz veya erişilemiyor',
        expectedValue: 'Geçerli sertifika',
        evidence: [
          { label: 'Issuer', value: ctx.page.sslIssuer ?? '—', kind: 'text' },
          { label: 'Bitiş', value: ctx.page.sslExpiresAt ?? '—', kind: 'text' },
        ],
        recommendation: ctx.page.sslValid ? undefined : "Let's Encrypt veya hosting panelinden SSL yenileyin.",
      };
    },
  }),
  createChecker({
    id: 'http.ssl_expiry',
    category: 'http',
    title: 'SSL Sertifika Bitiş Tarihi',
    description: 'Sertifika yakında dolmamalı.',
    run(ctx) {
      if (!ctx.page.sslExpiresAt) {
        return { severity: 'WARNING', foundValue: 'Bilinmiyor', expectedValue: '30+ gün', evidence: [] };
      }
      const days = Math.floor((new Date(ctx.page.sslExpiresAt).getTime() - Date.now()) / 86400000);
      return {
        severity: days > 30 ? 'SUCCESS' : days > 7 ? 'WARNING' : 'CRITICAL',
        foundValue: `${days} gün kaldı`,
        expectedValue: '30+ gün',
        evidence: [{ label: 'Bitiş tarihi', value: ctx.page.sslExpiresAt, kind: 'text' }],
        recommendation: days > 30 ? undefined : 'SSL sertifikasını yenileyin.',
      };
    },
  }),
  createChecker({
    id: 'http.redirect_chain',
    category: 'http',
    title: 'Yönlendirme Zinciri',
    description: 'Aşırı yönlendirme olmamalı.',
    run(ctx) {
      const count = ctx.page.redirectChain.length;
      const ok = count <= 3;
      return {
        severity: ok ? 'SUCCESS' : 'WARNING',
        foundValue: `${count} adım`,
        expectedValue: '≤ 3 adım',
        evidence: ctx.page.redirectChain.map((h, i) => ({
          label: `Hop ${i + 1}`,
          value: `${h.status} ${h.url}`,
          kind: 'url' as const,
        })),
        recommendation: ok ? undefined : 'Gereksiz redirect kurallarını azaltın.',
      };
    },
  }),
  createChecker({
    id: 'http.infinite_redirect',
    category: 'http',
    title: 'Sonsuz Yönlendirme',
    description: 'Redirect döngüsü olmamalı.',
    run(ctx) {
      const hasLoop = ctx.page.networkErrors.some((e) => e.includes('Sonsuz'));
      return {
        severity: hasLoop ? 'CRITICAL' : 'SUCCESS',
        foundValue: hasLoop ? 'Döngü var' : 'Yok',
        expectedValue: 'Yok',
        evidence: ctx.page.redirectChain.map((h) => ({ label: 'URL', value: h.url, kind: 'url' as const })),
        recommendation: hasLoop ? '.htaccess / nginx redirect kurallarını düzeltin.' : undefined,
      };
    },
  }),
  createChecker({
    id: 'http.www_consistency',
    category: 'http',
    title: 'www / non-www Tutarlılığı',
    description: 'Başlangıç ve final hostname tutarlı olmalı.',
    run(ctx) {
      const issue = ctx.page.networkErrors.find((e) => e.includes('www tutarsızlığı'));
      return {
        severity: issue ? 'WARNING' : 'SUCCESS',
        foundValue: ctx.page.finalUrl,
        expectedValue: 'Tutarlı hostname',
        evidence: [
          { label: 'İstenen', value: ctx.url, kind: 'url' },
          { label: 'Final', value: ctx.page.finalUrl, kind: 'url' },
        ],
        recommendation: issue ? 'Tek canonical hostname seçin (www veya non-www).' : undefined,
      };
    },
  }),
  createChecker({
    id: 'http.load_time',
    category: 'http',
    title: 'Sayfa Yüklenme Süresi',
    description: 'Sayfa 4 saniyeden kısa sürede yüklenmeli.',
    run(ctx) {
      const ms = ctx.page.loadTimeMs;
      return {
        severity: ms < LOAD_MS ? 'SUCCESS' : ms < LOAD_MS * 2 ? 'WARNING' : 'CRITICAL',
        foundValue: `${ms}ms`,
        expectedValue: `< ${LOAD_MS}ms`,
        evidence: [{ label: 'Load time', value: `${ms}ms`, kind: 'text' }],
        recommendation: ms < LOAD_MS ? undefined : 'Görsel optimizasyonu, cache ve CDN kullanın.',
      };
    },
  }),
  createChecker({
    id: 'http.ttfb',
    category: 'http',
    title: 'Time To First Byte (TTFB)',
    description: 'Sunucu ilk byte yanıtı hızlı olmalı.',
    run(ctx) {
      const ms = ctx.page.ttfbMs;
      return {
        severity: ms < TTFB_MS ? 'SUCCESS' : ms < TTFB_MS * 2 ? 'WARNING' : 'CRITICAL',
        foundValue: `${ms}ms`,
        expectedValue: `< ${TTFB_MS}ms`,
        evidence: [{ label: 'TTFB', value: `${ms}ms`, kind: 'text' }],
        recommendation: ms < TTFB_MS ? undefined : 'Hosting performansını ve sunucu cache ayarlarını iyileştirin.',
      };
    },
  }),
];
