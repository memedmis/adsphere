'use client';

import { useMemo, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatMonitorDate } from './monitor-parts';

export type AuditResultItem = {
  id: string;
  category: string;
  title: string;
  description: string;
  severity: 'SUCCESS' | 'WARNING' | 'CRITICAL' | 'SKIPPED';
  status: 'success' | 'warning' | 'critical' | 'skipped';
  evidence: Array<{ label: string; value: string; kind?: string }>;
  recommendation?: string;
  url: string;
  foundValue?: string;
  expectedValue?: string;
  checkedAt: string;
};

export type AuditRun = {
  checkId: string;
  siteName: string;
  url: string;
  score: number | null;
  summary: { success?: number; warning?: number; critical?: number; skipped?: number; total?: number } | null;
  results: AuditResultItem[];
  checkedAt: string;
  hasScreenshot?: boolean;
};

const CATEGORY_LABELS: Record<string, string> = {
  http: 'HTTP & Erişim',
  robots: 'robots.txt',
  sitemap: 'Sitemap',
  html: 'HTML Etiketleri',
  headings: 'Heading Yapısı',
  google_tags: 'Google Etiketleri',
  marketing_tags: 'Marketing Tagleri',
  forms: 'Form Analizi',
  cta: 'CTA Analizi',
  phone: 'Telefon',
  whatsapp: 'WhatsApp',
  email: 'E-posta',
  social: 'Sosyal Medya',
  performance: 'Performans',
  security: 'Güvenlik',
  seo: 'SEO',
  images: 'Görseller',
  mobile: 'Mobil',
  landing_health: 'Reklam Landing',
  google_ads: 'Google Ads',
};

function statusIcon(status: string) {
  if (status === 'success') return '🟢';
  if (status === 'warning') return '🟡';
  if (status === 'critical') return '🔴';
  return '⚪';
}

function statusBadgeClass(status: string) {
  if (status === 'critical') return 'bg-red-100 text-red-800 border-red-200';
  if (status === 'warning') return 'bg-amber-100 text-amber-900 border-amber-200';
  if (status === 'skipped') return 'bg-slate-100 text-slate-600 border-slate-200';
  return 'bg-emerald-100 text-emerald-800 border-emerald-200';
}

type Props = {
  runs: AuditRun[];
  aggregate: { success: number; warning: number; critical: number; skipped: number; total: number };
  onScreenshot?: (checkId: string) => void;
  screenshotLoadingId?: string | null;
  t: (key: string) => string;
};

export function MonitorAuditView({ runs, aggregate, onScreenshot, screenshotLoadingId, t }: Props) {
  const [selectedRunUrl, setSelectedRunUrl] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const activeRun = useMemo(() => {
    if (!runs.length) return null;
    if (selectedRunUrl) return runs.find((r) => r.url === selectedRunUrl) ?? runs[0];
    return runs[0];
  }, [runs, selectedRunUrl]);

  const filteredResults = useMemo(() => {
    if (!activeRun) return [];
    const items = activeRun.results as AuditResultItem[];
    if (categoryFilter === 'all') return items;
    return items.filter((r) => r.category === categoryFilter);
  }, [activeRun, categoryFilter]);

  const selected = filteredResults.find((r) => r.id === selectedId) ?? null;

  const categories = useMemo(() => {
    if (!activeRun) return [];
    return [...new Set((activeRun.results as AuditResultItem[]).map((r) => r.category))];
  }, [activeRun]);

  if (!activeRun) return null;

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Card><CardContent className="py-4"><p className="text-xs text-muted-foreground">{t('auditTotal')}</p><p className="text-2xl font-semibold">{aggregate.total || activeRun.summary?.total || 0}</p></CardContent></Card>
        <Card><CardContent className="py-4"><p className="text-xs text-muted-foreground">🟢 {t('auditSuccess')}</p><p className="text-2xl font-semibold text-emerald-700">{activeRun.summary?.success ?? aggregate.success}</p></CardContent></Card>
        <Card><CardContent className="py-4"><p className="text-xs text-muted-foreground">🟡 {t('auditWarning')}</p><p className="text-2xl font-semibold text-amber-700">{activeRun.summary?.warning ?? aggregate.warning}</p></CardContent></Card>
        <Card><CardContent className="py-4"><p className="text-xs text-muted-foreground">🔴 {t('auditCritical')}</p><p className="text-2xl font-semibold text-red-700">{activeRun.summary?.critical ?? aggregate.critical}</p></CardContent></Card>
        <Card><CardContent className="py-4"><p className="text-xs text-muted-foreground">⚪ {t('auditSkipped')}</p><p className="text-2xl font-semibold">{activeRun.summary?.skipped ?? aggregate.skipped}</p></CardContent></Card>
      </div>

      {runs.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {runs.map((run) => (
            <Button
              key={run.url}
              size="sm"
              variant={activeRun.url === run.url ? 'default' : 'outline'}
              onClick={() => {
                setSelectedRunUrl(run.url);
                setSelectedId(null);
              }}
            >
              {run.siteName} · {new URL(run.url).hostname}
            </Button>
          ))}
        </div>
      )}

      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div>
            <p className="font-medium">{activeRun.siteName}</p>
            <p className="truncate text-xs font-mono text-muted-foreground">{activeRun.url}</p>
            <p className="text-xs text-muted-foreground">{formatMonitorDate(activeRun.checkedAt)}</p>
          </div>
          <div className="text-right">
            <p className="text-3xl font-bold">{activeRun.score ?? '—'}</p>
            <p className="text-xs text-muted-foreground">{t('auditScore')}</p>
          </div>
          {activeRun.hasScreenshot && onScreenshot && (
            <Button
              variant="outline"
              size="sm"
              disabled={screenshotLoadingId === activeRun.checkId}
              onClick={() => onScreenshot(activeRun.checkId)}
            >
              Screenshot
            </Button>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={categoryFilter === 'all' ? 'default' : 'outline'} onClick={() => setCategoryFilter('all')}>
          {t('auditAllCategories')}
        </Button>
        {categories.map((cat) => (
          <Button
            key={cat}
            size="sm"
            variant={categoryFilter === cat ? 'default' : 'outline'}
            onClick={() => setCategoryFilter(cat)}
          >
            {CATEGORY_LABELS[cat] ?? cat}
          </Button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="space-y-2 lg:col-span-2">
          {filteredResults.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedId(item.id)}
              className={`w-full rounded-lg border p-3 text-left transition hover:bg-muted/40 ${
                selectedId === item.id ? 'border-primary bg-primary/5' : 'border-border'
              }`}
            >
              <div className="flex items-start gap-2">
                <span className="text-base">{statusIcon(item.status)}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium leading-snug">{item.title}</p>
                  <p className="text-xs text-muted-foreground">{CATEGORY_LABELS[item.category] ?? item.category}</p>
                </div>
                <Badge variant="outline" className={`text-[10px] ${statusBadgeClass(item.status)}`}>
                  {item.severity === 'SKIPPED' ? t('auditNotChecked') : item.severity}
                </Badge>
              </div>
            </button>
          ))}
        </div>

        <Card className="lg:col-span-3">
          <CardContent className="space-y-4 py-5">
            {!selected ? (
              <p className="text-sm text-muted-foreground">{t('auditSelectItem')}</p>
            ) : (
              <>
                <div className="flex items-start gap-2">
                  <span className="text-xl">{statusIcon(selected.status)}</span>
                  <div>
                    <h3 className="text-lg font-semibold">{selected.title}</h3>
                    <p className="text-sm text-muted-foreground">{selected.description}</p>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-md border p-3">
                    <p className="text-xs font-medium uppercase text-muted-foreground">{t('auditFound')}</p>
                    <p className="mt-1 text-sm">{selected.foundValue ?? '—'}</p>
                  </div>
                  <div className="rounded-md border p-3">
                    <p className="text-xs font-medium uppercase text-muted-foreground">{t('auditExpected')}</p>
                    <p className="mt-1 text-sm">{selected.expectedValue ?? '—'}</p>
                  </div>
                </div>

                {selected.evidence.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-sm font-medium">{t('auditEvidence')}</p>
                    <div className="rounded-md border bg-muted/30 p-3 space-y-2">
                      {selected.evidence.map((ev, idx) => (
                        <div key={`${ev.label}-${idx}`}>
                          <p className="text-xs font-medium text-muted-foreground">{ev.label}</p>
                          {ev.kind === 'code' ? (
                            <pre className="mt-1 overflow-x-auto whitespace-pre-wrap rounded bg-background p-2 text-xs">{ev.value}</pre>
                          ) : (
                            <p className="mt-1 break-all text-sm">{ev.value}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {selected.recommendation && (
                  <div className="rounded-md border border-amber-200 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/30">
                    <p className="text-xs font-medium uppercase text-muted-foreground">{t('auditRecommendation')}</p>
                    <p className="mt-1 text-sm">{selected.recommendation}</p>
                  </div>
                )}

                <p className="text-xs text-muted-foreground">
                  {t('auditCheckedAt')}: {formatMonitorDate(selected.checkedAt)}
                </p>
                <p className="truncate text-xs font-mono text-muted-foreground">{selected.url}</p>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
