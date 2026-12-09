'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ChevronDown, RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { MonitorStatusDot, formatMonitorDate } from './monitor-parts';
import { MonitorScanOverviewTable, type ScanOverviewRow } from './monitor-scan-overview-table';

export type MonitorIssueEvidence = {
  label: string;
  value: string;
  kind?: 'code' | 'text' | 'url' | 'bool';
};

export type MonitorTopIssue = {
  id: string;
  title: string;
  severity: string;
  userMessage?: string;
  issueCode?: string;
  landingPageUrl?: string | null;
  suggestion?: string | null;
  evidence?: { items?: MonitorIssueEvidence[]; scannedUrl?: string; checkedAt?: string } | null;
};

export type MonitorSiteScoreSummary = {
  criticalCount: number;
  warningCount: number;
  landingPageCount: number;
  scoreExplanation: string;
  scanSummary?: string | null;
  scannedAt?: string | null;
  topIssues: MonitorTopIssue[];
  scanOverview?: ScanOverviewRow[] | null;
};

export type MonitorSiteRow = {
  id: string;
  name: string;
  url: string;
  healthScore: number;
  status: string;
  lastCheckedAt?: string;
  scoreSummary?: MonitorSiteScoreSummary | null;
};

function severityBadgeClass(severity: string) {
  return severity === 'CRITICAL'
    ? 'bg-red-100 text-red-800 border-red-200'
    : 'bg-amber-100 text-amber-900 border-amber-200';
}

export function MonitorEvidenceItems({ items }: { items: MonitorIssueEvidence[] }) {
  if (!items.length) return null;
  return (
    <div className="mt-2 space-y-2 rounded-md border border-blue-200/60 bg-blue-50/50 p-3 dark:border-blue-900/40 dark:bg-blue-950/20">
      {items.slice(0, 6).map((item, index) => (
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
  );
}

type MonitorSiteCardProps = {
  site: MonitorSiteRow;
  index: number;
  checking: boolean;
  onCheck: () => void;
  onDelete: () => void;
  runCheckLabel: string;
};

export function MonitorSiteCard({
  site,
  index,
  checking,
  onCheck,
  onDelete,
  runCheckLabel,
}: MonitorSiteCardProps) {
  const summary = site.scoreSummary;
  const scoreColor =
    site.healthScore >= 75 ? 'text-emerald-600' : site.healthScore >= 50 ? 'text-amber-600' : 'text-red-600';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04 }}
      className="rounded-lg border"
    >
      <div className="flex items-start justify-between gap-3 p-3">
        <div className="min-w-0 flex items-start gap-3">
          <MonitorStatusDot status={site.status} />
          <div className="min-w-0 flex-1">
            <Link
              href={`/dashboard/monitor/sites/${site.id}`}
              className="font-medium hover:underline truncate block"
            >
              {site.name}
            </Link>
            <p className="text-xs text-muted-foreground truncate">
              {site.url}
              {site.lastCheckedAt && <> · {formatMonitorDate(site.lastCheckedAt)}</>}
            </p>
            {summary && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {summary.criticalCount > 0 && (
                  <Badge variant="outline" className={severityBadgeClass('CRITICAL')}>
                    {summary.criticalCount} kritik
                  </Badge>
                )}
                {summary.warningCount > 0 && (
                  <Badge variant="outline" className={severityBadgeClass('WARNING')}>
                    {summary.warningCount} uyarı
                  </Badge>
                )}
                {summary.landingPageCount > 0 && (
                  <Badge variant="outline" className="text-muted-foreground">
                    {summary.landingPageCount} landing
                  </Badge>
                )}
              </div>
            )}
            {summary?.scoreExplanation && (
              <p className="mt-2 text-xs text-muted-foreground">{summary.scoreExplanation}</p>
            )}
            {summary?.scanOverview && summary.scanOverview.length > 0 && (
              <div className="mt-3">
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Tarama Özeti
                </p>
                <MonitorScanOverviewTable rows={summary.scanOverview} compact />
              </div>
            )}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className={`text-2xl font-semibold tabular-nums ${scoreColor}`}>{site.healthScore}</span>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              disabled={checking}
              onClick={onCheck}
              title={runCheckLabel}
            >
              <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
            </Button>
            <Button variant="ghost" size="icon" onClick={onDelete} title="Siteyi sil">
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        </div>
      </div>

      {summary && summary.topIssues.length > 0 && (
        <div className="border-t px-3 pb-3">
          <Accordion type="single" className="w-full">
            {summary.topIssues.slice(0, 3).map((issue) => (
              <AccordionItem key={issue.id} value={issue.id} className="border-b-0">
                <AccordionTrigger itemValue={issue.id} className="py-2 text-sm hover:no-underline">
                  <div className="flex min-w-0 flex-1 items-center gap-2 text-left">
                    <Badge variant="outline" className={`shrink-0 ${severityBadgeClass(issue.severity)}`}>
                      {issue.severity === 'CRITICAL' ? 'Kritik' : 'Uyarı'}
                    </Badge>
                    <span className="truncate font-medium">{issue.title}</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent itemValue={issue.id} className="pb-2 pt-0">
                  {issue.userMessage && (
                    <p className="text-sm text-muted-foreground">{issue.userMessage}</p>
                  )}
                  {issue.landingPageUrl && (
                    <p className="mt-1 break-all font-mono text-xs text-muted-foreground">
                      {issue.landingPageUrl}
                    </p>
                  )}
                  {issue.suggestion && (
                    <p className="mt-2 rounded-md border bg-muted/40 p-2 text-xs">{issue.suggestion}</p>
                  )}
                  {issue.evidence?.items && issue.evidence.items.length > 0 && (
                    <MonitorEvidenceItems items={issue.evidence.items} />
                  )}
                  <Link
                    href={`/dashboard/monitor/sites/${site.id}`}
                    className="mt-2 inline-flex items-center gap-1 text-xs text-primary hover:underline"
                  >
                    Tüm detaylar
                    <ChevronDown className="h-3 w-3 rotate-[-90deg]" />
                  </Link>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      )}
    </motion.div>
  );
}
