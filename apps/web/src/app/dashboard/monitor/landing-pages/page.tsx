'use client';

import { useQuery } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { EmptyState, LoadingCard, PageHeader } from '@/components/dashboard/analytics-page-parts';
import { Card, CardContent } from '@/components/ui/card';
import { useOrganization } from '@/components/providers/organization-provider';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { MonitorFeedback, MonitorStatusDot, formatMonitorDate } from '../components/monitor-parts';
import { MonitorRunCheckButton } from '../components/monitor-run-check-button';

export default function MonitorLandingPagesPage() {
  const { t } = useTranslation();
  const { organizationId } = useOrganization();
  const token = getAccessToken();

  const query = useQuery({
    queryKey: ['monitor-landing-summary', organizationId],
    queryFn: () => api.getMonitorLandingSummary(organizationId!, token!),
    enabled: Boolean(token && organizationId),
  });

  const pages = query.data?.pages ?? [];

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <PageHeader title={t('monitorLandingTitle')} subtitle={t('monitorLandingSubtitle')} />
          <MonitorRunCheckButton />
        </div>

        <MonitorFeedback message={t('monitorLandingHostNote')} variant="info" />

        {query.isLoading ? (
          <LoadingCard />
        ) : pages.length === 0 ? (
          <EmptyState message={t('monitorEmptyLanding')} />
        ) : (
          <div className="space-y-3">
            {pages.map((lp) => (
              <Card key={String(lp.url ?? lp.id)}>
                <CardContent className="flex items-center gap-3 py-4">
                  <MonitorStatusDot status={String(lp.status ?? 'HEALTHY')} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {String(lp.hostname ?? '—')}
                      {lp.pathname && String(lp.pathname) !== '/' && (
                        <span className="text-muted-foreground">{String(lp.pathname)}</span>
                      )}
                    </p>
                    <p className="truncate text-xs font-mono text-muted-foreground">{String(lp.url)}</p>
                    <p className="text-xs text-muted-foreground">
                      {lp.monitorSiteName && `${String(lp.monitorSiteName)} · `}
                      {lp.lastCheckedAt
                        ? formatMonitorDate(lp.lastCheckedAt as string)
                        : t('monitorNotCheckedYet')}
                    </p>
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
