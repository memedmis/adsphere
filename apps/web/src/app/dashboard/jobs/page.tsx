'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { EmptyState, PageHeader } from '@/components/dashboard/analytics-page-parts';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useTranslation } from '@/hooks/use-translation';
import { useRealtime } from '@/hooks/use-realtime';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';

type JobRow = {
  id: string;
  name: string;
  state: string;
  attemptsMade: number;
  durationMs: number | null;
  failedReason?: string;
};

type QueueData = {
  name: string;
  health: string;
  counts: Record<string, number>;
  jobs: JobRow[];
};

export default function JobsPage() {
  const { t } = useTranslation();
  const token = getAccessToken();
  const queryClient = useQueryClient();

  useRealtime({
    onQueueUpdate: () => queryClient.invalidateQueries({ queryKey: ['jobs-dashboard'] }),
  });

  const query = useQuery({
    queryKey: ['jobs-dashboard'],
    queryFn: () => api.getJobsDashboard(token!),
    enabled: Boolean(token),
    refetchInterval: 10000,
  });

  const queues = (query.data?.queues || []) as QueueData[];

  async function handleRetry(queueName: string, jobId: string) {
    if (!token) return;
    await api.retryJob(queueName, jobId, token);
    queryClient.invalidateQueries({ queryKey: ['jobs-dashboard'] });
  }

  async function handleCancel(queueName: string, jobId: string) {
    if (!token) return;
    await api.cancelJob(queueName, jobId, token);
    queryClient.invalidateQueries({ queryKey: ['jobs-dashboard'] });
  }

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader title={t('jobsTitle')} subtitle={t('jobsSubtitle')} />
        {query.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : queues.length === 0 ? (
          <EmptyState message={t('noData')} />
        ) : (
          queues.map((queue) => (
            <Card key={queue.name}>
              <CardContent className="p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold">{queue.name}</h3>
                  <span className="text-sm text-muted-foreground">
                    {t('queueHealth')}: {queue.health}
                  </span>
                </div>
                <div className="flex flex-wrap gap-4 text-sm">
                  {Object.entries(queue.counts).map(([key, value]) => (
                    <span key={key}>
                      {key}: <strong>{value}</strong>
                    </span>
                  ))}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="py-2 text-left">ID</th>
                        <th className="py-2 text-left">{t('action')}</th>
                        <th className="py-2 text-left">{t('status')}</th>
                        <th className="py-2 text-left">{t('duration')}</th>
                        <th className="py-2 text-left" />
                      </tr>
                    </thead>
                    <tbody>
                      {queue.jobs.map((job) => (
                        <tr key={job.id} className="border-b">
                          <td className="py-2 font-mono text-xs">{job.id}</td>
                          <td className="py-2">{job.name}</td>
                          <td className="py-2">{job.state}</td>
                          <td className="py-2">{job.durationMs ?? '—'} ms</td>
                          <td className="py-2 text-right space-x-2">
                            {job.state === 'failed' && (
                              <Button size="sm" variant="outline" onClick={() => handleRetry(queue.name, job.id!)}>
                                {t('retry')}
                              </Button>
                            )}
                            {(job.state === 'waiting' || job.state === 'delayed') && (
                              <Button size="sm" variant="ghost" onClick={() => handleCancel(queue.name, job.id!)}>
                                {t('cancel')}
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </DashboardShell>
  );
}
