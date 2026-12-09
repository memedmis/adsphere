'use client';

import { Megaphone, TrendingUp } from 'lucide-react';
import { useTranslation } from '@/hooks/use-translation';
import { cn } from '@/lib/utils';

const BAR_HEIGHTS = [38, 52, 44, 68, 58, 82, 74, 91, 65, 88, 72, 95];

const CAMPAIGNS = [
  { nameKey: 'authPreviewCampaign1' as const, spend: '₺8.420', pct: 92 },
  { nameKey: 'authPreviewCampaign2' as const, spend: '₺5.180', pct: 68 },
  { nameKey: 'authPreviewCampaign3' as const, spend: '₺3.940', pct: 51 },
];

export function AuthPanelPreview({ active }: { active: boolean }) {
  const { t } = useTranslation();

  return (
    <div
      className={cn(
        'rounded-xl border border-border/80 bg-muted/20 p-4 shadow-sm',
        active ? 'auth-preview-enter' : 'opacity-0',
      )}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-primary" />
          <p className="text-sm font-semibold text-foreground">{t('authPreviewChartTitle')}</p>
        </div>
        <span className="rounded-md bg-success/10 px-2 py-0.5 text-[10px] font-semibold text-success">
          +18%
        </span>
      </div>

      <div className="flex h-24 items-end gap-1.5 rounded-lg border border-border/60 bg-background/80 px-3 pb-2 pt-3">
        {BAR_HEIGHTS.map((height, index) => (
          <div
            key={index}
            className="flex flex-1 flex-col justify-end"
          >
            <div
              className={cn(
                'w-full rounded-t-sm bg-gradient-to-t from-primary/70 to-primary/30',
                active && 'auth-bar-grow',
              )}
              style={{
                height: `${height}%`,
                animationDelay: active ? `${index * 45}ms` : undefined,
              }}
            />
          </div>
        ))}
      </div>

      <div className="mt-4 space-y-2">
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          {t('authPreviewCampaignsTitle')}
        </p>
        {CAMPAIGNS.map((row, index) => (
          <div
            key={row.nameKey}
            className={cn('rounded-lg border border-border/60 bg-background/70 px-3 py-2', active && 'auth-row-enter')}
            style={{ animationDelay: active ? `${400 + index * 80}ms` : undefined }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <Megaphone className="h-3.5 w-3.5 shrink-0 text-chart-1" />
                <span className="truncate text-xs font-medium">{t(row.nameKey)}</span>
              </div>
              <span className="shrink-0 text-xs font-semibold tabular-nums">{row.spend}</span>
            </div>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted">
              <div
                className={cn('h-full rounded-full bg-primary/70', active && 'auth-bar-grow-h')}
                style={{
                  width: active ? `${row.pct}%` : '0%',
                  animationDelay: active ? `${500 + index * 80}ms` : undefined,
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
