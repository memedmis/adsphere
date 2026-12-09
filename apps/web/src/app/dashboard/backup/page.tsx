'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { EmptyState, PageHeader } from '@/components/dashboard/analytics-page-parts';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useOrganization } from '@/components/providers/organization-provider';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';

export default function BackupPage() {
  const { t } = useTranslation();
  const { organizationId } = useOrganization();
  const token = getAccessToken();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['backup-history', organizationId],
    queryFn: () => api.getBackupHistory(token!, organizationId),
    enabled: Boolean(token),
  });

  const items = (query.data || []) as Array<{
    id: string;
    filename: string;
    sizeBytes: number;
    type: string;
    createdAt: string;
  }>;

  async function handleBackup() {
    if (!token) return;
    await api.createBackup(token, organizationId);
    queryClient.invalidateQueries({ queryKey: ['backup-history', organizationId] });
  }

  async function handleRestore(backupId: string) {
    if (!token) return;
    await api.restoreBackup(backupId, token);
  }

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader title={t('backupTitle')} subtitle={t('backupSubtitle')} />
        <Button onClick={handleBackup}>{t('manualBackup')}</Button>
        {query.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : items.length === 0 ? (
          <EmptyState message={t('noData')} />
        ) : (
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b bg-muted/40"><th className="px-4 py-3 text-left">File</th><th className="px-4 py-3 text-left">Size</th><th className="px-4 py-3 text-left">Type</th><th className="px-4 py-3 text-left">{t('when')}</th><th className="px-4 py-3 text-left" /></tr></thead>
                <tbody>
                  {items.map((row) => (
                    <tr key={row.id} className="border-b">
                      <td className="px-4 py-3">{row.filename}</td>
                      <td className="px-4 py-3">{(row.sizeBytes / 1024).toFixed(1)} KB</td>
                      <td className="px-4 py-3">{row.type}</td>
                      <td className="px-4 py-3">{new Date(row.createdAt).toLocaleString()}</td>
                      <td className="px-4 py-3"><Button size="sm" variant="outline" onClick={() => handleRestore(row.id)}>{t('restore')}</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardShell>
  );
}
