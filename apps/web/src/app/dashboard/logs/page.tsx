'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { EmptyState, PageHeader } from '@/components/dashboard/analytics-page-parts';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';

export default function LogsPage() {
  const { t } = useTranslation();
  const token = getAccessToken();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');

  const query = useQuery({
    queryKey: ['app-logs', search, category],
    queryFn: () =>
      api.getAppLogs(token!, {
        ...(search && { search }),
        ...(category && { category }),
      }),
    enabled: Boolean(token),
  });

  const items = (query.data?.items || []) as Array<{
    id: string;
    category: string;
    level: string;
    message: string;
    createdAt: string;
  }>;

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader title={t('logsTitle')} subtitle={t('logsSubtitle')} />
        <div className="flex flex-wrap gap-3">
          <Input placeholder={t('searchPlaceholder')} value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-xs" />
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-10 rounded-md border bg-background px-3 text-sm">
            <option value="">{t('filterAll')}</option>
            {['API', 'CRON', 'QUEUE', 'SYNC', 'AI', 'WEBHOOK'].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        {query.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : items.length === 0 ? (
          <EmptyState message={t('noLogs')} />
        ) : (
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b bg-muted/40"><th className="px-4 py-3 text-left">Category</th><th className="px-4 py-3 text-left">Level</th><th className="px-4 py-3 text-left">Message</th><th className="px-4 py-3 text-left">{t('when')}</th></tr></thead>
                <tbody>
                  {items.map((log) => (
                    <tr key={log.id} className="border-b">
                      <td className="px-4 py-3">{log.category}</td>
                      <td className="px-4 py-3">{log.level}</td>
                      <td className="px-4 py-3">{log.message}</td>
                      <td className="px-4 py-3">{new Date(log.createdAt).toLocaleString()}</td>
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
