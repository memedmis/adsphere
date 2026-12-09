'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { EmptyState, LoadingCard, PageHeader } from '@/components/dashboard/analytics-page-parts';
import { useOrganization } from '@/components/providers/organization-provider';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api, ApiError } from '@/lib/api';
import { MonitorFeedback } from '../components/monitor-parts';
import { MonitorRunCheckButton } from '../components/monitor-run-check-button';
import { MonitorAuditView, type AuditRun } from '../components/monitor-audit-view';

export default function MonitorChecksPage() {
  const { t } = useTranslation();
  const { organizationId } = useOrganization();
  const token = getAccessToken();
  const [message, setMessage] = useState('');
  const [screenshotLoadingId, setScreenshotLoadingId] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['monitor-audit', organizationId],
    queryFn: () => api.getMonitorAudit(organizationId!, token!),
    enabled: Boolean(token && organizationId),
  });

  async function openScreenshot(checkId: string) {
    if (!token || !organizationId) return;
    setScreenshotLoadingId(checkId);
    try {
      const blob = await api.getMonitorScreenshotBlob(organizationId, checkId, token);
      const objectUrl = URL.createObjectURL(blob);
      window.open(objectUrl, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : 'Screenshot yüklenemedi.');
    } finally {
      setScreenshotLoadingId(null);
    }
  }

  const runs = (query.data?.runs ?? []) as AuditRun[];
  const hasAudit = runs.some((run) => run.results.length > 0);
  const aggregate = query.data?.aggregate ?? { success: 0, warning: 0, critical: 0, skipped: 0, total: 0 };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <PageHeader title={t('monitorChecksTitle')} subtitle={t('monitorAuditSubtitle')} />
          <MonitorRunCheckButton />
        </div>

        <MonitorFeedback message={t('monitorAuditHint')} variant="info" />
        {message && <MonitorFeedback message={message} variant="error" />}

        {query.isLoading ? (
          <LoadingCard />
        ) : query.isError ? (
          <MonitorFeedback message="Denetim sonuçları yüklenemedi." variant="error" />
        ) : !hasAudit ? (
          <EmptyState message={t('monitorAuditEmpty')} />
        ) : (
          <MonitorAuditView
            runs={runs}
            aggregate={aggregate}
            onScreenshot={openScreenshot}
            screenshotLoadingId={screenshotLoadingId}
            t={t}
          />
        )}
      </div>
    </DashboardShell>
  );
}
