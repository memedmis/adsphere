'use client';

import { useMemo, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { EmptyState } from '@/components/dashboard/analytics-page-parts';
import { formatMonitorDate } from './monitor-parts';

export type MonitorAlertRecord = Record<string, unknown>;

type ScanReport = Record<string, unknown>;

function severityClass(severity: string) {
  return severity === 'CRITICAL'
    ? 'bg-red-100 text-red-800 border-red-200'
    : 'bg-amber-100 text-amber-900 border-amber-200';
}

function resolvedBadgeClass(source: string) {
  return source === 'MANUAL'
    ? 'bg-slate-100 text-slate-700 border-slate-200'
    : 'bg-emerald-100 text-emerald-800 border-emerald-200';
}

function alertPageUrl(alert: MonitorAlertRecord): string {
  const evidence = alert.evidence as { scannedUrl?: string } | undefined;
  if (evidence?.scannedUrl) return evidence.scannedUrl;
  if (alert.landingPageUrl) return String(alert.landingPageUrl);
  const site = alert.monitorSite as { url?: string } | undefined;
  return site?.url ?? 'unknown';
}

function formatPageLabel(url: string): { title: string; path: string } {
  try {
    const u = new URL(url);
    const path = u.pathname === '/' ? '' : u.pathname.replace(/\/+$/, '');
    return { title: u.hostname, path: path || '/' };
  } catch {
    return { title: url, path: '' };
  }
}

function groupAlertsByPage(alerts: MonitorAlertRecord[]) {
  const map = new Map<string, MonitorAlertRecord[]>();
  for (const alert of alerts) {
    const url = alertPageUrl(alert);
    const key = url.replace(/\/+$/, '') || url;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(alert);
  }
  return [...map.entries()]
    .map(([url, items]) => ({
      url,
      alerts: items.sort((a, b) => {
        const rank = (s: string) => (s === 'CRITICAL' ? 0 : 1);
        return rank(String(a.severity)) - rank(String(b.severity));
      }),
      critical: items.filter((a) => a.severity === 'CRITICAL').length,
      warning: items.filter((a) => a.severity !== 'CRITICAL').length,
    }))
    .sort((a, b) => b.critical - a.critical || b.warning - a.warning || a.url.localeCompare(b.url));
}

function aggregateBatchReports(reports: ScanReport[]) {
  if (!reports.length) return null;
  const latestTime = new Date(String(reports[0].createdAt)).getTime();
  const batch = reports.filter(
    (r) => latestTime - new Date(String(r.createdAt)).getTime() <= 3 * 60 * 1000,
  );
  const pagesChecked = batch.reduce((sum, r) => sum + Number(r.pagesChecked ?? 0), 0);
  const issueCount = batch.reduce((sum, r) => sum + Number(r.issueCount ?? 0), 0);
  const scores = batch.map((r) => Number(r.score ?? 0)).filter((s) => s > 0);
  const avgScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
  const sites = [...new Set(batch.map((r) => (r.monitorSite as { name?: string })?.name).filter(Boolean))];
  let critical = 0;
  let warning = 0;
  for (const r of batch) {
    const findings = (r.findings as Array<{ severity?: string }>) ?? [];
    critical += findings.filter((f) => f.severity === 'CRITICAL').length;
    warning += findings.filter((f) => f.severity === 'WARNING').length;
  }
  return {
    batch,
    pagesChecked,
    issueCount,
    avgScore,
    sites,
    critical,
    warning,
    createdAt: reports[0].createdAt as string,
  };
}

function AlertCardInner({
  alert,
  resolved,
  onResolve,
  resolving,
  t,
}: {
  alert: MonitorAlertRecord;
  resolved?: boolean;
  onResolve?: () => void;
  resolving?: boolean;
  t: (key: string) => string;
}) {
  const source = String(alert.resolvedSource ?? '');

  return (
    <div
      className={`rounded-lg border bg-card p-4 ${
        resolved ? 'border-border/60 opacity-90' : alert.severity === 'CRITICAL' ? 'border-red-200/70' : 'border-amber-200/50'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {resolved ? (
              <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${resolvedBadgeClass(source)}`}>
                {source === 'MANUAL' ? t('monitorResolvedManual') : t('monitorResolvedAuto')}
              </span>
            ) : (
              <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${severityClass(String(alert.severity ?? 'WARNING'))}`}>
                {alert.severity === 'CRITICAL' ? t('monitorCritical') : t('monitorWarning')}
              </span>
            )}
            <p className="font-medium">{String(alert.title)}</p>
          </div>

          <p className="text-sm text-muted-foreground">{String(alert.userMessage)}</p>

          {!resolved && alert.suggestion && (
            <div className="rounded-md border bg-muted/40 p-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{t('monitorActionRequired')}</p>
              <p className="mt-1 text-sm text-foreground">{String(alert.suggestion)}</p>
            </div>
          )}

          {!resolved && alert.evidence && (
            <div className="rounded-md border border-blue-200/60 bg-blue-50/50 p-3 dark:border-blue-900/40 dark:bg-blue-950/20">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{t('monitorAlertEvidence')}</p>
              <div className="mt-2 space-y-2">
                {(
                  (alert.evidence as { items?: Array<{ label: string; value: string; kind?: string }> }).items ?? []
                ).map((item, index) => (
                  <div key={`${item.label}-${index}`}>
                    <p className="text-xs font-medium text-foreground">{item.label}</p>
                    {item.kind === 'code' ? (
                      <pre className="mt-1 overflow-x-auto rounded bg-muted p-2 text-xs text-muted-foreground whitespace-pre-wrap">
                        {item.value}
                      </pre>
                    ) : (
                      <p className="mt-0.5 break-all text-xs text-muted-foreground">{item.value}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {resolved && alert.resolutionMessage && (
            <p className="text-sm text-emerald-800 dark:text-emerald-300">{String(alert.resolutionMessage)}</p>
          )}

          <p className="text-xs text-muted-foreground">
            {resolved
              ? formatMonitorDate(alert.resolvedAt as string)
              : formatMonitorDate(
                  (alert.evidence as { checkedAt?: string } | undefined)?.checkedAt ??
                    ((alert.updatedAt as string) ?? (alert.createdAt as string)),
                )}
          </p>
        </div>
        {!resolved && onResolve && (
          <Button variant="outline" size="sm" disabled={resolving} onClick={onResolve}>
            {t('monitorResolveAlert')}
          </Button>
        )}
      </div>
    </div>
  );
}

function AlertPageAccordion({
  groups,
  resolved,
  openItems,
  onOpenChange,
  onResolve,
  resolving,
  t,
}: {
  groups: ReturnType<typeof groupAlertsByPage>;
  resolved?: boolean;
  openItems: string[];
  onOpenChange: (items: string[]) => void;
  onResolve?: (id: string) => void;
  resolving?: boolean;
  t: (key: string) => string;
}) {
  if (groups.length === 0) return null;

  return (
    <Accordion type="multiple" value={openItems} onValueChange={onOpenChange} className="space-y-2">
      {groups.map((group) => {
        const { title, path } = formatPageLabel(group.url);
        return (
          <AccordionItem key={group.url} value={group.url} className="overflow-hidden rounded-xl border bg-card shadow-sm">
            <AccordionTrigger
              itemValue={group.url}
              className="rounded-none border-b border-transparent px-4 py-3 hover:bg-muted/30 data-[state=open]:border-border/60"
            >
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-left">
                <span className="font-semibold">{title}</span>
                {path !== '/' && (
                  <span className="truncate font-mono text-xs text-muted-foreground">{path}</span>
                )}
                {group.critical > 0 && (
                  <Badge variant="outline" className="border-red-200 bg-red-50 text-red-800">
                    {group.critical} {t('monitorCritical')}
                  </Badge>
                )}
                {group.warning > 0 && (
                  <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-900">
                    {group.warning} {t('monitorWarning')}
                  </Badge>
                )}
              </div>
            </AccordionTrigger>
            <AccordionContent itemValue={group.url} className="space-y-3 px-4 pb-4 pt-3">
              <p className="truncate font-mono text-xs text-muted-foreground">{group.url}</p>
              {group.alerts.map((alert) => (
                <AlertCardInner
                  key={String(alert.id)}
                  alert={alert}
                  resolved={resolved}
                  t={t}
                  resolving={resolving}
                  onResolve={onResolve ? () => onResolve(String(alert.id)) : undefined}
                />
              ))}
            </AccordionContent>
          </AccordionItem>
        );
      })}
    </Accordion>
  );
}

type Props = {
  activeAlerts: MonitorAlertRecord[];
  resolvedAlerts: MonitorAlertRecord[];
  reports: ScanReport[];
  onResolve: (alertId: string) => void;
  resolving?: boolean;
  t: (key: string) => string;
};

export function MonitorAlertsView({ activeAlerts, resolvedAlerts, reports, onResolve, resolving, t }: Props) {
  const activeGroups = useMemo(() => groupAlertsByPage(activeAlerts), [activeAlerts]);
  const resolvedGroups = useMemo(() => groupAlertsByPage(resolvedAlerts), [resolvedAlerts]);
  const batchSummary = useMemo(() => aggregateBatchReports(reports), [reports]);

  const [activeOpen, setActiveOpen] = useState<string[]>(() => activeGroups.slice(0, 3).map((g) => g.url));
  const [resolvedOpen, setResolvedOpen] = useState<string[]>([]);

  const totalCritical = activeAlerts.filter((a) => a.severity === 'CRITICAL').length;
  const totalWarning = activeAlerts.filter((a) => a.severity !== 'CRITICAL').length;

  return (
    <div className="space-y-6">
      {batchSummary && (
        <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
          <CardContent className="space-y-4 py-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">{t('monitorLatestReport')}</p>
                <p className="mt-1 text-xs text-muted-foreground">{formatMonitorDate(batchSummary.createdAt)}</p>
                {batchSummary.sites.length > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {batchSummary.sites.join(' · ')}
                  </p>
                )}
              </div>
              {batchSummary.avgScore != null && (
                <div className="text-right">
                  <p className="text-3xl font-bold">{batchSummary.avgScore}</p>
                  <p className="text-xs text-muted-foreground">{t('auditScore')}</p>
                </div>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border bg-background/80 p-3">
                <p className="text-xs text-muted-foreground">{t('monitorReportPages')}</p>
                <p className="text-2xl font-semibold">{batchSummary.pagesChecked}</p>
              </div>
              <div className="rounded-lg border bg-background/80 p-3">
                <p className="text-xs text-muted-foreground">🔴 {t('monitorCritical')}</p>
                <p className="text-2xl font-semibold text-red-700">{batchSummary.critical || totalCritical}</p>
              </div>
              <div className="rounded-lg border bg-background/80 p-3">
                <p className="text-xs text-muted-foreground">🟡 {t('monitorWarning')}</p>
                <p className="text-2xl font-semibold text-amber-700">{batchSummary.warning || totalWarning}</p>
              </div>
              <div className="rounded-lg border bg-background/80 p-3">
                <p className="text-xs text-muted-foreground">{t('monitorReportLandingUrls')}</p>
                <p className="text-2xl font-semibold">{activeGroups.length}</p>
              </div>
            </div>

            <p className="text-sm text-muted-foreground">
              {batchSummary.pagesChecked} {t('monitorReportPagesHint')} —{' '}
              {batchSummary.critical || totalCritical} {t('monitorCritical').toLowerCase()},{' '}
              {batchSummary.warning || totalWarning} {t('monitorWarning').toLowerCase()}.
            </p>
          </CardContent>
        </Card>
      )}

      {(totalCritical > 0 || totalWarning > 0) && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Card><CardContent className="py-4"><p className="text-xs text-muted-foreground">{t('monitorAlertsPagesWithIssues')}</p><p className="text-2xl font-semibold">{activeGroups.length}</p></CardContent></Card>
          <Card><CardContent className="py-4"><p className="text-xs text-muted-foreground">🔴 {t('monitorCritical')}</p><p className="text-2xl font-semibold text-red-700">{totalCritical}</p></CardContent></Card>
          <Card><CardContent className="py-4"><p className="text-xs text-muted-foreground">🟡 {t('monitorWarning')}</p><p className="text-2xl font-semibold text-amber-700">{totalWarning}</p></CardContent></Card>
        </div>
      )}

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">{t('monitorActiveAlertsSection')}</h2>
        {activeGroups.length === 0 ? (
          <EmptyState message={t('monitorNoActiveAlerts')} />
        ) : (
          <AlertPageAccordion
            groups={activeGroups}
            openItems={activeOpen}
            onOpenChange={setActiveOpen}
            onResolve={onResolve}
            resolving={resolving}
            t={t}
          />
        )}
      </section>

      {resolvedGroups.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">{t('monitorResolvedAlertsSection')}</h2>
          <AlertPageAccordion
            groups={resolvedGroups}
            resolved
            openItems={resolvedOpen}
            onOpenChange={setResolvedOpen}
            t={t}
          />
        </section>
      )}
    </div>
  );
}
