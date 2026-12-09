'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useTranslation } from '@/hooks/use-translation';

export function AnalyticsFiltersBar({
  filters,
  onChange,
  options,
}: {
  filters: { startDate?: string; endDate?: string; country?: string; campaign?: string; device?: string };
  onChange: (key: string, value: string) => void;
  options?: { countries?: string[]; campaigns?: string[]; devices?: string[] };
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap gap-3">
      <input
        type="date"
        value={filters.startDate || ''}
        onChange={(e) => onChange('startDate', e.target.value)}
        className="h-10 rounded-md border bg-background px-3 text-sm"
      />
      <input
        type="date"
        value={filters.endDate || ''}
        onChange={(e) => onChange('endDate', e.target.value)}
        className="h-10 rounded-md border bg-background px-3 text-sm"
      />
      {options?.countries && (
        <select
          value={filters.country || ''}
          onChange={(e) => onChange('country', e.target.value)}
          className="h-10 rounded-md border bg-background px-3 text-sm"
        >
          <option value="">{t('filterAll')}</option>
          {options.countries.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      )}
      {options?.campaigns && (
        <select
          value={filters.campaign || ''}
          onChange={(e) => onChange('campaign', e.target.value)}
          className="h-10 rounded-md border bg-background px-3 text-sm"
        >
          <option value="">{t('filterAll')}</option>
          {options.campaigns.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      )}
      {options?.devices && (
        <select
          value={filters.device || ''}
          onChange={(e) => onChange('device', e.target.value)}
          className="h-10 rounded-md border bg-background px-3 text-sm"
        >
          <option value="">{t('filterAll')}</option>
          {options.devices.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
      )}
    </div>
  );
}

export function PageHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="space-y-1">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
      <p className="text-sm text-muted-foreground sm:text-base">{subtitle}</p>
    </div>
  );
}

export function LoadingCard() {
  return (
    <Card>
      <CardHeader><CardTitle><Skeleton className="h-6 w-32" /></CardTitle></CardHeader>
      <CardContent><Skeleton className="h-64 w-full" /></CardContent>
    </Card>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <Card className="border-dashed shadow-card">
      <CardContent className="flex flex-col items-center gap-2 py-14 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
          <span className="text-lg">—</span>
        </div>
        <p className="max-w-md text-sm text-muted-foreground">{message}</p>
      </CardContent>
    </Card>
  );
}
