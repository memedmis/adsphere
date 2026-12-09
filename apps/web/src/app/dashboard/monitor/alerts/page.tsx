'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { LoadingCard, PageHeader } from '@/components/dashboard/analytics-page-parts';
import { useOrganization } from '@/components/providers/organization-provider';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { MonitorRunCheckButton } from '../components/monitor-run-check-button';
import { MonitorAlertsView } from '../components/monitor-alerts-view';

export default function MonitorAlertsPage() {
  const { t } = useTranslation();
  const { organizationId } = useOrganization();
  const token = getAccessToken();
  const queryClient = useQueryClient();

  const alertsQuery = useQuery({
    queryKey: ['monitor-alerts', organizationId],
    queryFn: () => api.getMonitorAlerts(organizationId!, token!),
    enabled: Boolean(token && organizationId),
  });

  const reportsQuery = useQuery({
    queryKey: ['monitor-reports', organizationId],
    queryFn: () => api.getMonitorReports(organizationId!, token!) as Promise<Array<Record<string, unknown>>>,
    enabled: Boolean(token && organizationId),
  });

  const resolveMutation = useMutation({
    mutationFn: (alertId: string) => api.resolveMonitorAlert(organizationId!, alertId, token!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['monitor-alerts', organizationId] });
      queryClient.invalidateQueries({ queryKey: ['monitor-dashboard', organizationId] });
    },
  });

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <PageHeader title={t('monitorAlertsTitle')} subtitle={t('monitorAlertsSubtitle')} />
          <MonitorRunCheckButton />
        </div>

        {reportsQuery.isLoading || alertsQuery.isLoading ? (
          <LoadingCard />
        ) : (
          <MonitorAlertsView
            activeAlerts={alertsQuery.data?.active ?? []}
            resolvedAlerts={alertsQuery.data?.resolved ?? []}
            reports={reportsQuery.data ?? []}
            onResolve={(id) => resolveMutation.mutate(id)}
            resolving={resolveMutation.isPending}
            t={t}
          />
        )}
      </div>
    </DashboardShell>
  );
}
