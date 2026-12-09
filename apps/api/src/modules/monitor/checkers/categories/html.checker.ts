import { createChecker } from '../base/create-checker';
import type { MonitorChecker } from '../types';

export const htmlCheckers: MonitorChecker[] = [
  createChecker({
    id: 'html.title',
    category: 'html',
    title: 'Title Etiketi',
    description: 'Sayfa title etiketi olmalı ve uygun uzunlukta olmalı.',
    run(ctx) {
      const { title, titleLength } = ctx.page.parsed;
      if (!title) {
        return {
          severity: 'CRITICAL',
          foundValue: 'Yok',
          expectedValue: '30–60 karakter',
          recommendation: 'Her landing page için benzersiz title ekleyin.',
          evidence: [],
        };
      }
      const severity = titleLength >= 30 && titleLength <= 60 ? 'SUCCESS' : titleLength < 15 ? 'CRITICAL' : 'WARNING';
      return {
        severity,
        foundValue: title,
        expectedValue: '30–60 karakter',
        evidence: [{ label: 'Uzunluk', value: String(titleLength), kind: 'text' }],
        recommendation: severity === 'SUCCESS' ? undefined : 'Title uzunluğunu 30–60 karakter aralığına getirin.',
      };
    },
  }),
  createChecker({
    id: 'html.meta_description',
    category: 'html',
    title: 'Meta Description',
    description: 'Meta description olmalı ve uygun uzunlukta olmalı.',
    run(ctx) {
      const { metaDescription, metaDescriptionLength } = ctx.page.parsed;
      if (!metaDescription) {
        return { severity: 'WARNING', foundValue: 'Yok', expectedValue: '120–160 karakter', evidence: [] };
      }
      const severity =
        metaDescriptionLength >= 120 && metaDescriptionLength <= 160
          ? 'SUCCESS'
          : metaDescriptionLength < 50
            ? 'WARNING'
            : 'WARNING';
      return {
        severity,
        foundValue: metaDescription.slice(0, 120),
        expectedValue: '120–160 karakter',
        evidence: [{ label: 'Uzunluk', value: String(metaDescriptionLength), kind: 'text' }],
      };
    },
  }),
  createChecker({
    id: 'html.canonical',
    category: 'html',
    title: 'Canonical URL',
    description: 'Canonical etiketi tanımlı olmalı.',
    run(ctx) {
      const canonical = ctx.page.parsed.canonical;
      return {
        severity: canonical ? 'SUCCESS' : 'WARNING',
        foundValue: canonical ?? 'Yok',
        expectedValue: 'Self-referencing canonical',
        evidence: canonical ? [{ label: 'Canonical', value: canonical, kind: 'url' }] : [],
        recommendation: canonical ? undefined : '<link rel="canonical"> ekleyin.',
      };
    },
  }),
  createChecker({
    id: 'html.meta_robots',
    category: 'html',
    title: 'Meta Robots',
    description: 'Landing page noindex olmamalı.',
    run(ctx) {
      const robots = ctx.page.parsed.metaRobots?.toLowerCase() ?? '';
      const noindex = robots.includes('noindex');
      return {
        severity: noindex ? 'CRITICAL' : 'SUCCESS',
        foundValue: robots || 'Yok (index varsayılan)',
        expectedValue: 'index, follow',
        evidence: [{ label: 'Meta robots', value: robots || '—', kind: 'text' }],
        recommendation: noindex ? 'Reklam landing page noindex olmamalı — meta robots düzeltin.' : undefined,
      };
    },
  }),
  createChecker({
    id: 'html.viewport',
    category: 'html',
    title: 'Viewport Meta',
    description: 'Mobil uyumluluk için viewport gerekli.',
    run(ctx) {
      const viewport = ctx.page.parsed.viewport;
      return {
        severity: viewport ? 'SUCCESS' : 'CRITICAL',
        foundValue: viewport ?? 'Yok',
        expectedValue: 'width=device-width',
        evidence: viewport ? [{ label: 'Viewport', value: viewport, kind: 'text' }] : [],
        recommendation: viewport ? undefined : '<meta name="viewport" content="width=device-width"> ekleyin.',
      };
    },
  }),
  createChecker({
    id: 'html.charset',
    category: 'html',
    title: 'Charset',
    description: 'Karakter seti tanımlı olmalı.',
    run(ctx) {
      const charset = ctx.page.parsed.charset;
      return {
        severity: charset ? 'SUCCESS' : 'WARNING',
        foundValue: charset ?? 'Yok',
        expectedValue: 'UTF-8',
        evidence: [],
      };
    },
  }),
  createChecker({
    id: 'html.language',
    category: 'html',
    title: 'HTML Language',
    description: 'html lang attribute tanımlı olmalı.',
    run(ctx) {
      const lang = ctx.page.parsed.language;
      return {
        severity: lang ? 'SUCCESS' : 'WARNING',
        foundValue: lang ?? 'Yok',
        expectedValue: 'tr veya hedef dil',
        evidence: [],
        recommendation: lang ? undefined : '<html lang="tr"> ekleyin.',
      };
    },
  }),
];

export const headingCheckers: MonitorChecker[] = [
  createChecker({
    id: 'headings.h1_exists',
    category: 'headings',
    title: 'H1 Var mı',
    description: 'Sayfada en az bir H1 olmalı.',
    run(ctx) {
      const count = ctx.page.parsed.h1Texts.length;
      return {
        severity: count > 0 ? 'SUCCESS' : 'CRITICAL',
        foundValue: count > 0 ? ctx.page.parsed.h1Texts[0] : 'Yok',
        expectedValue: '1 H1',
        evidence: ctx.page.parsed.h1Texts.map((h, i) => ({ label: `H1 ${i + 1}`, value: h, kind: 'text' as const })),
        recommendation: count > 0 ? undefined : 'Sayfaya ana başlık (H1) ekleyin.',
      };
    },
  }),
  createChecker({
    id: 'headings.h1_single',
    category: 'headings',
    title: 'Tek H1',
    description: 'Birden fazla H1 olmamalı.',
    run(ctx) {
      const count = ctx.page.parsed.h1Texts.length;
      return {
        severity: count <= 1 ? 'SUCCESS' : 'WARNING',
        foundValue: `${count} adet H1`,
        expectedValue: '1 adet',
        evidence: ctx.page.parsed.h1Texts.map((h, i) => ({ label: `H1 ${i + 1}`, value: h, kind: 'text' as const })),
        recommendation: count <= 1 ? undefined : 'Fazla H1 etiketlerini H2/H3 yapın.',
      };
    },
  }),
  createChecker({
    id: 'headings.h2_structure',
    category: 'headings',
    title: 'H2 Yapısı',
    description: 'İçerik hiyerarşisi için H2 kullanımı.',
    run(ctx) {
      const count = ctx.page.parsed.h2Count;
      return {
        severity: count > 0 ? 'SUCCESS' : 'WARNING',
        foundValue: `${count} H2`,
        expectedValue: '≥ 1 H2',
        evidence: [{ label: 'H2 sayısı', value: String(count), kind: 'text' }],
      };
    },
  }),
];
