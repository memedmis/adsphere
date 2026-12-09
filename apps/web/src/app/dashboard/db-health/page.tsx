'use client';

import { useQuery } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { EmptyState, PageHeader } from '@/components/dashboard/analytics-page-parts';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';

export default function DbHealthPage() {
  const { t } = useTranslation();
  const token = getAccessToken();

  const query = useQuery({
    queryKey: ['db-health'],
    queryFn: () => api.getDbHealth(token!),
    enabled: Boolean(token),
  });

  const data = query.data as {
    databaseSizeBytes?: number;
    tableStats?: Array<{ table: string; rows: number }>;
    slowQueries?: Array<{ endpoint: string; method: string; durationMs: number }>;
    poolStatus?: string;
    connectionCount?: number;
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader title={t('dbHealthTitle')} subtitle={t('dbHealthSubtitle')} />
        {query.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : !data ? (
          <EmptyState message={t('noData')} />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">DB Size</p><p className="text-xl font-semibold">{((data.databaseSizeBytes || 0) / 1024 / 1024).toFixed(2)} MB</p></CardContent></Card>
              <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Pool</p><p className="text-xl font-semibold">{data.poolStatus}</p></CardContent></Card>
              <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Connections</p><p className="text-xl font-semibold">{data.connectionCount}</p></CardContent></Card>
            </div>
            <Card>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b bg-muted/40"><th className="px-4 py-3 text-left">Table</th><th className="px-4 py-3 text-left">Rows</th></tr></thead>
                  <tbody>
                    {(data.tableStats || []).map((row) => (
                      <tr key={row.table} className="border-b"><td className="px-4 py-3">{row.table}</td><td className="px-4 py-3">{row.rows}</td></tr>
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
