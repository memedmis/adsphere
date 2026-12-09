'use client';

import { useQuery } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { EmptyState, PageHeader } from '@/components/dashboard/analytics-page-parts';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';

export default function ApiHealthPage() {
  const { t } = useTranslation();
  const token = getAccessToken();

  const query = useQuery({
    queryKey: ['api-health'],
    queryFn: () => api.getApiHealth(token!),
    enabled: Boolean(token),
    refetchInterval: 30000,
  });

  const services = (query.data?.services || []) as Array<{
    service: string;
    status: string;
    latencyMs: number;
    statusCode?: number;
  }>;

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader title={t('apiHealthTitle')} subtitle={t('apiHealthSubtitle')} />
        {query.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : services.length === 0 ? (
          <EmptyState message={t('noData')} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((svc) => (
              <Card key={svc.service}>
                <CardContent className="p-4">
                  <p className="font-semibold capitalize">{svc.service}</p>
                  <p className="text-sm text-muted-foreground">{t('status')}: {svc.status}</p>
                  <p className="text-sm">{t('latency')}: {svc.latencyMs} ms</p>
                  {svc.statusCode && <p className="text-xs font-mono">HTTP {svc.statusCode}</p>}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
