'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { EmptyState, PageHeader } from '@/components/dashboard/analytics-page-parts';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';

export default function ErrorsPage() {
  const { t } = useTranslation();
  const token = getAccessToken();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['error-center'],
    queryFn: () => api.getErrors(token!),
    enabled: Boolean(token),
  });

  const items = (query.data?.items || []) as Array<{
    id: string;
    route: string;
    method: string;
    message: string;
    severity: string;
    status: string;
    createdAt: string;
  }>;

  async function setStatus(id: string, status: string) {
    if (!token) return;
    await api.updateErrorStatus(id, status, token);
    queryClient.invalidateQueries({ queryKey: ['error-center'] });
  }

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader title={t('errorsTitle')} subtitle={t('errorsSubtitle')} />
        {query.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : items.length === 0 ? (
          <EmptyState message={t('noErrors')} />
        ) : (
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="px-4 py-3 text-left">Route</th>
                    <th className="px-4 py-3 text-left">Message</th>
                    <th className="px-4 py-3 text-left">Severity</th>
                    <th className="px-4 py-3 text-left">{t('status')}</th>
                    <th className="px-4 py-3 text-left" />
                  </tr>
                </thead>
                <tbody>
                  {items.map((row) => (
                    <tr key={row.id} className="border-b">
                      <td className="px-4 py-3 font-mono text-xs">{row.method} {row.route}</td>
                      <td className="px-4 py-3">{row.message}</td>
                      <td className="px-4 py-3">{row.severity}</td>
                      <td className="px-4 py-3">{row.status}</td>
                      <td className="px-4 py-3 space-x-2">
                        <Button size="sm" variant="outline" onClick={() => setStatus(row.id, 'RESOLVED')}>{t('resolve')}</Button>
                        <Button size="sm" variant="ghost" onClick={() => setStatus(row.id, 'IGNORED')}>{t('ignore')}</Button>
                      </td>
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
