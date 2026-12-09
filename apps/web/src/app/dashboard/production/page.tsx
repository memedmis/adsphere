'use client';

import { useQuery } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { EmptyState, PageHeader } from '@/components/dashboard/analytics-page-parts';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';

export default function ProductionPage() {
  const { t } = useTranslation();
  const token = getAccessToken();

  const prodQuery = useQuery({
    queryKey: ['production-info'],
    queryFn: () => api.getProductionInfo(token!),
    enabled: Boolean(token),
  });

  const cacheQuery = useQuery({
    queryKey: ['cache-config'],
    queryFn: () => api.getCacheConfig(token!),
    enabled: Boolean(token),
  });

  const info = prodQuery.data as Record<string, string | number> | undefined;

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader title={t('productionTitle')} subtitle={t('productionSubtitle')} />
        {prodQuery.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : !info ? (
          <EmptyState message={t('noData')} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Card><CardContent className="p-4"><p className="text-sm">{t('nodeVersion')}</p><p className="font-semibold">{info.nodeVersion}</p></CardContent></Card>
            <Card><CardContent className="p-4"><p className="text-sm">{t('appVersion')}</p><p className="font-semibold">{info.appVersion}</p></CardContent></Card>
            <Card><CardContent className="p-4"><p className="text-sm">{t('gitCommit')}</p><p className="font-semibold font-mono text-xs">{info.gitCommit}</p></CardContent></Card>
            <Card><CardContent className="p-4"><p className="text-sm">{t('uptime')}</p><p className="font-semibold">{info.uptimeSeconds}s</p></CardContent></Card>
            <Card><CardContent className="p-4"><p className="text-sm">Environment</p><p className="font-semibold">{info.environment}</p></CardContent></Card>
            <Card><CardContent className="p-4"><p className="text-sm">Cache TTL</p><p className="font-semibold">{cacheQuery.data?.ttlSeconds ?? info.cacheTtlSeconds}s</p></CardContent></Card>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
