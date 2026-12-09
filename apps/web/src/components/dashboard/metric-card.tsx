'use client';

import type { LucideIcon } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

type Accent = 'primary' | 'chart-2' | 'chart-3' | 'chart-4' | 'chart-5' | 'muted';

const accentStyles: Record<Accent, string> = {
  primary: 'border-l-primary/50 bg-primary/[0.06]',
  'chart-2': 'border-l-chart-2/50 bg-chart-2/[0.06]',
  'chart-3': 'border-l-chart-3/50 bg-chart-3/[0.06]',
  'chart-4': 'border-l-chart-4/50 bg-chart-4/[0.06]',
  'chart-5': 'border-l-chart-5/50 bg-chart-5/[0.06]',
  muted: 'border-l-border bg-muted/30',
};

const iconStyles: Record<Accent, string> = {
  primary: 'bg-primary/10 text-primary',
  'chart-2': 'bg-chart-2/10 text-chart-2',
  'chart-3': 'bg-chart-3/10 text-chart-3',
  'chart-4': 'bg-chart-4/10 text-chart-4',
  'chart-5': 'bg-chart-5/10 text-chart-5',
  muted: 'bg-muted text-muted-foreground',
};

export function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = 'primary',
  loading,
  compact,
  className,
}: {
  title: string;
  value: string;
  subtitle?: string;
  icon?: LucideIcon;
  accent?: Accent;
  loading?: boolean;
  compact?: boolean;
  className?: string;
}) {
  return (
    <Card
      className={cn(
        'border border-border/80 border-l-[3px] shadow-card transition-shadow hover:shadow-card-hover',
        accentStyles[accent],
        compact && 'border-l-2',
        className,
      )}
    >
      <CardContent className={cn('p-4', compact && 'p-3')}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</p>
            {loading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <p className={cn('font-semibold tracking-tight', compact ? 'text-xl' : 'text-2xl')}>{value}</p>
            )}
            {subtitle && !loading && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          {Icon && (
            <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', iconStyles[accent])}>
              <Icon className="h-4 w-4" />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function ScoreRing({
  score,
  max = 100,
  loading,
  label,
}: {
  score: number;
  max?: number;
  loading?: boolean;
  label: string;
}) {
  const pct = Math.min(100, Math.max(0, (score / max) * 100));

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative flex h-28 w-28 items-center justify-center">
        <div
          className="absolute inset-0 rounded-full opacity-90"
          style={{
            background: `conic-gradient(hsl(var(--primary)) ${pct * 3.6}deg, hsl(var(--muted)) 0deg)`,
          }}
        />
        <div className="absolute inset-[6px] flex items-center justify-center rounded-full bg-card shadow-inner">
          {loading ? (
            <Skeleton className="h-8 w-12" />
          ) : (
            <span className="text-2xl font-semibold tabular-nums">{score}</span>
          )}
        </div>
      </div>
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
    </div>
  );
}
