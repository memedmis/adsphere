'use client';

import { useQuery } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { EmptyState, PageHeader } from '@/components/dashboard/analytics-page-parts';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';

export default function PerformancePage() {
  const { t } = useTranslation();
  const token = getAccessToken();

  const query = useQuery({
    queryKey: ['performance-metrics'],
    queryFn: () => api.getPerformanceMetrics(token!),
    enabled: Boolean(token),
    refetchInterval: 15000,
  });

  const data = query.data as {
    memory?: { rssMb: number; heapUsedMb: number; heapTotalMb: number };
    uptimeSeconds?: number;
    slowEndpoints?: Array<{ endpoint: string; avgMs: number; maxMs: number; requests: number }>;
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader title={t('performanceTitle')} subtitle={t('performanceSubtitle')} />
        {query.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : !data ? (
          <EmptyState message={t('noData')} />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-4">
              <Card><CardContent className="p-4"><p className="text-sm">RSS</p><p className="text-xl font-semibold">{data.memory?.rssMb} MB</p></CardContent></Card>
              <Card><CardContent className="p-4"><p className="text-sm">Heap Used</p><p className="text-xl font-semibold">{data.memory?.heapUsedMb} MB</p></CardContent></Card>
              <Card><CardContent className="p-4"><p className="text-sm">Heap Total</p><p className="text-xl font-semibold">{data.memory?.heapTotalMb} MB</p></CardContent></Card>
              <Card><CardContent className="p-4"><p className="text-sm">{t('uptime')}</p><p className="text-xl font-semibold">{data.uptimeSeconds}s</p></CardContent></Card>
            </div>
            <Card>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b bg-muted/40"><th className="px-4 py-3 text-left">Endpoint</th><th className="px-4 py-3 text-left">Avg ms</th><th className="px-4 py-3 text-left">Max ms</th><th className="px-4 py-3 text-left">Requests</th></tr></thead>
                  <tbody>
                    {(data.slowEndpoints || []).map((row) => (
                      <tr key={row.endpoint} className="border-b"><td className="px-4 py-3 font-mono text-xs">{row.endpoint}</td><td className="px-4 py-3">{row.avgMs}</td><td className="px-4 py-3">{row.maxMs}</td><td className="px-4 py-3">{row.requests}</td></tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </DashboardShell>
  );
}
