'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { EmptyState, PageHeader } from '@/components/dashboard/analytics-page-parts';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useOrganization } from '@/components/providers/organization-provider';
import { useTranslation } from '@/hooks/use-translation';
import { useRealtime } from '@/hooks/use-realtime';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';

type SyncRow = {
  id: string;
  platform: string;
  accountName: string;
  startedAt: string;
  completedAt: string | null;
  durationMs: number | null;
  success: boolean;
  recordsProcessed: number;
  error: string | null;
  retryCount: number;
};

export default function SyncHistoryPage() {
  const { t } = useTranslation();
  const { organizationId } = useOrganization();
  const token = getAccessToken();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useRealtime({
    onSyncUpdate: () => queryClient.invalidateQueries({ queryKey: ['sync-history', organizationId] }),
  });

  const query = useQuery({
    queryKey: ['sync-history', organizationId],
    queryFn: () => api.getSyncHistory(organizationId, token!),
    enabled: Boolean(token && organizationId),
  });

  const detailQuery = useQuery({
    queryKey: ['sync-detail', organizationId, selectedId],
    queryFn: () => api.getSyncDetail(organizationId, selectedId!, token!),
    enabled: Boolean(token && organizationId && selectedId),
  });

  const items = (query.data?.items || []) as SyncRow[];

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader title={t('syncHistoryTitle')} subtitle={t('syncHistorySubtitle')} />
        {query.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : items.length === 0 ? (
          <EmptyState message={t('noSyncLogs')} />
        ) : (
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="px-4 py-3 text-left">Platform</th>
                    <th className="px-4 py-3 text-left">{t('when')}</th>
                    <th className="px-4 py-3 text-left">{t('duration')}</th>
                    <th className="px-4 py-3 text-left">{t('status')}</th>
                    <th className="px-4 py-3 text-left">{t('recordsProcessed')}</th>
                    <th className="px-4 py-3 text-left" />
                  </tr>
                </thead>
                <tbody>
                  {items.map((row) => (
                    <tr key={row.id} className="border-b">
                      <td className="px-4 py-3">{row.platform}</td>
                      <td className="px-4 py-3">{new Date(row.startedAt).toLocaleString()}</td>
                      <td className="px-4 py-3">{row.durationMs ?? '—'} ms</td>
                      <td className="px-4 py-3">{row.success ? 'OK' : 'FAIL'}</td>
                      <td className="px-4 py-3">{row.recordsProcessed}</td>
                      <td className="px-4 py-3">
                        <Button size="sm" variant="outline" onClick={() => setSelectedId(row.id)}>
                          {t('diffViewer')}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}

        {selectedId && detailQuery.data && (
          <Card>
            <CardContent className="p-4 space-y-2">
              <pre className="text-xs overflow-auto bg-muted p-3 rounded-md">
                {JSON.stringify(detailQuery.data, null, 2)}
              </pre>
              <Button variant="ghost" onClick={() => setSelectedId(null)}>
                {t('cancel')}
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardShell>
  );
}
