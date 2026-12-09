import { createChecker } from '../base/create-checker';
import type { MonitorChecker } from '../types';

export const formCheckers: MonitorChecker[] = [
  createChecker({
    id: 'forms.exists',
    category: 'forms',
    title: 'Form Var mı',
    description: 'Landing page dönüşüm formu içermeli.',
    run(ctx) {
      const count = ctx.page.parsed.forms.length;
      return {
        severity: count > 0 ? 'SUCCESS' : 'WARNING',
        foundValue: count > 0 ? `${count} form` : 'Form yok',
        expectedValue: '≥ 1 form',
        evidence: ctx.page.parsed.forms.map((f, i) => ({
          label: `Form ${i + 1}`,
          value: `${f.method?.toUpperCase()} → ${f.action ?? '(same page)'}`,
          kind: 'text' as const,
        })),
        recommendation: count > 0 ? undefined : 'Lead toplama formu ekleyin.',
      };
    },
  }),
  createChecker({
    id: 'forms.submit',
    category: 'forms',
    title: 'Submit Butonu',
    description: 'Formda submit butonu olmalı.',
    run(ctx) {
      const withSubmit = ctx.page.parsed.forms.filter((f) => f.hasSubmit).length;
      return {
        severity: withSubmit > 0 ? 'SUCCESS' : 'WARNING',
        foundValue: `${withSubmit}/${ctx.page.parsed.forms.length} formda submit var`,
        expectedValue: 'Submit mevcut',
        evidence: [],
      };
    },
  }),
  createChecker({
    id: 'forms.required_fields',
    category: 'forms',
    title: 'Required Alanlar',
    description: 'Kritik alanlar required olmalı.',
    run(ctx) {
      const total = ctx.page.parsed.forms.reduce((s, f) => s + f.requiredCount, 0);
      return {
        severity: total > 0 ? 'SUCCESS' : 'WARNING',
        foundValue: `${total} required alan`,
        expectedValue: '≥ 1 (telefon/e-posta)',
        evidence: [],
      };
    },
  }),
  createChecker({
    id: 'forms.ajax',
    category: 'forms',
    title: 'AJAX Submit',
    description: 'Modern formlar AJAX kullanabilir.',
    run(ctx) {
      const ajax = ctx.page.parsed.forms.some((f) => f.hasAjaxHint);
      return {
        severity: 'SUCCESS',
        foundValue: ajax ? 'AJAX ipucu var' : 'Klasik submit',
        expectedValue: 'Her iki yöntem kabul',
        evidence: [],
      };
    },
  }),
];

export const ctaCheckers: MonitorChecker[] = [
  createChecker({
    id: 'cta.conversion_buttons',
    category: 'cta',
    title: 'Dönüşüm CTA Metinleri',
    description: 'Ara, Randevu Al, Teklif Al, WhatsApp gibi CTA metinleri.',
    run(ctx) {
      const matches = ctx.page.parsed.ctaMatches;
      return {
        severity: matches.length > 0 ? 'SUCCESS' : 'WARNING',
        foundValue: matches.length ? matches.join(', ') : 'CTA bulunamadı',
        expectedValue: 'En az 1 dönüşüm CTA',
        evidence: matches.map((m) => ({ label: 'CTA', value: m, kind: 'text' as const })),
        recommendation: matches.length ? undefined : 'Belirgin dönüşüm butonları ekleyin.',
      };
    },
  }),
];

export const phoneCheckers: MonitorChecker[] = [
  createChecker({
    id: 'phone.tel_link',
    category: 'phone',
    title: 'tel: Linki',
    description: 'Tıklanabilir telefon linki olmalı.',
    run(ctx) {
      const links = ctx.page.parsed.telLinks;
      return {
        severity: links.length > 0 ? 'SUCCESS' : 'WARNING',
        foundValue: links[0] ?? 'Yok',
        expectedValue: 'tel:+90...',
        evidence: links.map((l) => ({ label: 'tel:', value: l, kind: 'text' as const })),
        recommendation: links.length ? undefined : '<a href="tel:+90..."> ekleyin.',
      };
    },
  }),
];

export const whatsappCheckers: MonitorChecker[] = [
  createChecker({
    id: 'whatsapp.link',
    category: 'whatsapp',
    title: 'WhatsApp Linki',
    description: 'wa.me veya whatsapp:// linki olmalı.',
    run(ctx) {
      const links = ctx.page.parsed.whatsappLinks;
      return {
        severity: links.length > 0 ? 'SUCCESS' : 'WARNING',
        foundValue: links[0] ?? 'Yok',
        expectedValue: 'https://wa.me/...',
        evidence: links.map((l) => ({ label: 'WhatsApp', value: l, kind: 'url' as const })),
        recommendation: links.length ? undefined : 'WhatsApp iletişim butonu ekleyin.',
      };
    },
  }),
];

export const emailCheckers: MonitorChecker[] = [
  createChecker({
    id: 'email.mailto',
    category: 'email',
    title: 'mailto: Linki',
    description: 'E-posta iletişim linki.',
    run(ctx) {
      const links = ctx.page.parsed.mailtoLinks;
      return {
        severity: links.length > 0 ? 'SUCCESS' : 'WARNING',
        foundValue: links[0] ?? 'Yok',
        expectedValue: 'mailto:info@...',
        evidence: links.map((l) => ({ label: 'mailto', value: l, kind: 'text' as const })),
      };
    },
  }),
];

export const socialCheckers: MonitorChecker[] = ['instagram', 'facebook', 'youtube', 'tiktok', 'linkedin'].map(
  (network) =>
    createChecker({
      id: `social.${network}`,
      category: 'social',
      title: `${network.charAt(0).toUpperCase()}${network.slice(1)}`,
      description: `${network} profil linki.`,
      run(ctx) {
        const links = ctx.page.parsed.socialLinks[network] ?? [];
        return {
          severity: links.length > 0 ? 'SUCCESS' : 'WARNING',
          foundValue: links[0] ?? 'Bulunamadı',
          expectedValue: 'Opsiyonel',
          evidence: links.slice(0, 2).map((l) => ({ label: network, value: l, kind: 'url' as const })),
        };
      },
    }),
);
