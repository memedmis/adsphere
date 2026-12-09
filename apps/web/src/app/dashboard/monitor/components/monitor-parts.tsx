'use client';

import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function MonitorStatusDot({ status }: { status: string }) {
  const color =
    status === 'HEALTHY' || status === 'SUCCESS'
      ? 'bg-emerald-500'
      : status === 'WARNING'
        ? 'bg-amber-500'
        : 'bg-red-500';
  return <span className={cn('inline-block h-2.5 w-2.5 rounded-full shrink-0', color)} />;
}

export function MonitorScoreCard({ score, label }: { score: number; label?: string }) {
  const color =
    score >= 75 ? 'text-emerald-600' : score >= 50 ? 'text-amber-600' : 'text-red-600';
  return (
    <Card>
      <CardContent className="py-6">
        <p className="text-sm text-muted-foreground">{label ?? 'Sağlık Skoru'}</p>
        <p className={cn('text-5xl font-semibold tabular-nums', color)}>{score}</p>
      </CardContent>
    </Card>
  );
}

export function MonitorStatCard({
  title,
  value,
  subtitle,
}: {
  title: string;
  value: string | number;
  subtitle?: string;
}) {
  return (
    <Card>
      <CardContent className="py-5">
        <p className="text-sm text-muted-foreground">{title}</p>
        <p className="text-3xl font-semibold tabular-nums">{value}</p>
        {subtitle && <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>}
      </CardContent>
    </Card>
  );
}

export function formatMonitorDate(value?: string | Date | null) {
  if (!value) return '—';
  const d = typeof value === 'string' ? new Date(value) : value;
  return d.toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' });
}

export function deriveTagSnapshotStatus(snapshot: {
  hasGtm?: boolean;
  hasGa4?: boolean;
  hasAdsConversion?: boolean;
  consentMode?: boolean;
}): string {
  if (!snapshot.hasGtm || !snapshot.hasGa4) return 'ERROR';
  if (!snapshot.hasAdsConversion || !snapshot.consentMode) return 'WARNING';
  return 'HEALTHY';
}

export function MonitorFeedback({
  message,
  variant = 'info',
}: {
  message: string;
  variant?: 'info' | 'success' | 'error' | 'warning';
}) {
  if (!message) return null;
  const styles =
    variant === 'error'
      ? 'border-destructive/40 bg-destructive/10 text-destructive'
      : variant === 'success'
        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
        : variant === 'warning'
          ? 'border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200'
          : 'border-border bg-muted/40 text-muted-foreground';
  return <p className={cn('rounded-lg border px-4 py-2 text-sm', styles)}>{message}</p>;
}

export function checkHasScreenshot(check: Record<string, unknown>): boolean {
  const screenshots = check.screenshots as Array<unknown> | undefined;
  return Boolean(screenshots?.length);
}
