'use client';

import { useQuery } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { EmptyState, LoadingCard, PageHeader } from '@/components/dashboard/analytics-page-parts';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useOrganization } from '@/components/providers/organization-provider';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { MonitorFeedback, MonitorStatusDot, formatMonitorDate } from '../components/monitor-parts';

type ConversionRow = {
  id: string;
  status: string;
  createdAt: string;
  userMessage?: string;
  adsConversionPresent?: boolean;
  conversionRequestSent?: boolean;
  ga4EventSent?: boolean;
  enhancedConversion?: boolean;
  playwrightRan?: boolean;
  healthy?: boolean;
  monitorSite?: { name?: string; url?: string; ga4AccountId?: string | null };
  landingPage?: { url?: string };
};

export default function MonitorConversionsPage() {
  const { t } = useTranslation();
  const { organizationId } = useOrganization();
  const token = getAccessToken();

  const query = useQuery({
    queryKey: ['monitor-conversions', organizationId],
    queryFn: () => api.getMonitorConversions(organizationId!, token!) as Promise<ConversionRow[]>,
    enabled: Boolean(token && organizationId),
  });

  const rows = query.data ?? [];

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader title={t('monitorConversionsTitle')} subtitle={t('monitorConversionsSubtitle')} />

        {query.isLoading ? (
          <LoadingCard />
        ) : query.isError ? (
          <MonitorFeedback
            message="Dönüşüm verileri yüklenemedi. API sunucusunun çalıştığını kontrol edin."
            variant="error"
          />
        ) : rows.length === 0 ? (
          <EmptyState message={t('monitorEmptyConversions')} />
        ) : (
          <div className="space-y-3">
            {rows.map((row) => (
              <Card key={row.id}>
                <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <MonitorStatusDot status={row.status} />
                      <p className="font-medium">{row.monitorSite?.name ?? '—'}</p>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                      {row.landingPage?.url ?? row.monitorSite?.url ?? '—'} ·{' '}
                      {formatMonitorDate(row.createdAt)}
                    </p>
                    {row.userMessage && (
                      <p className="mt-1 text-sm text-muted-foreground">{row.userMessage}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <Badge variant={row.adsConversionPresent ? 'default' : 'destructive'}>
                      Tag {row.adsConversionPresent ? '✓' : '✗'}
                    </Badge>
                    <Badge variant={row.conversionRequestSent ? 'default' : 'destructive'}>
                      Ping {row.conversionRequestSent ? '✓' : '✗'}
                    </Badge>
                    <Badge variant={row.ga4EventSent ? 'default' : 'secondary'}>
                      GA4 {row.ga4EventSent ? '✓' : '✗'}
                    </Badge>
                    <Badge variant={row.enhancedConversion ? 'default' : 'secondary'}>
                      Enhanced {row.enhancedConversion ? '✓' : '✗'}
                    </Badge>
                    {row.playwrightRan && (
                      <Badge variant="outline">Playwright</Badge>
                    )}
                    <Badge variant={row.healthy ? 'default' : 'destructive'}>
                      {row.healthy ? t('monitorHealthy') : t('monitorIssue')}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
