'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { EmptyState, PageHeader } from '@/components/dashboard/analytics-page-parts';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useOrganization } from '@/components/providers/organization-provider';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';

const FREQUENCIES = ['DAILY', 'WEEKLY', 'MONTHLY'] as const;
const FORMATS = ['CSV', 'EXCEL', 'PDF'] as const;

type ScheduledReport = {
  id: string;
  name: string;
  frequency: string;
  format: string;
  email: string;
  enabled: boolean;
};

export default function ScheduledReportsPage() {
  const { t } = useTranslation();
  const { organizationId } = useOrganization();
  const token = getAccessToken();
  const queryClient = useQueryClient();

  const [name, setName] = useState('');
  const [frequency, setFrequency] = useState<string>('WEEKLY');
  const [format, setFormat] = useState<string>('PDF');
  const [email, setEmail] = useState('');

  const query = useQuery({
    queryKey: ['scheduled-reports', organizationId],
    queryFn: () => api.getScheduledReports(organizationId, token!),
    enabled: Boolean(token && organizationId),
  });

  const reports = (query.data || []) as ScheduledReport[];

  const createMutation = useMutation({
    mutationFn: () =>
      api.createScheduledReport(organizationId, token!, { name, frequency, format, email }),
    onSuccess: () => {
      setName('');
      setEmail('');
      queryClient.invalidateQueries({ queryKey: ['scheduled-reports', organizationId] });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (id: string) => api.toggleScheduledReport(id, token!),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['scheduled-reports', organizationId] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteScheduledReport(id, token!),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['scheduled-reports', organizationId] }),
  });

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader title={t('scheduledReportsTitle')} subtitle={t('scheduledReportsSubtitle')} />

        <Card>
          <CardHeader>
            <CardTitle>{t('createScheduledReport')}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3 items-end">
            <div className="space-y-1">
              <label className="text-sm font-medium">{t('reportName')}</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} className="w-48" />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">{t('frequency')}</label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
                className="h-10 rounded-md border bg-background px-3 text-sm block"
              >
                {FREQUENCIES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">{t('format')}</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="h-10 rounded-md border bg-background px-3 text-sm block"
              >
                {FORMATS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">{t('email')}</label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-56"
              />
            </div>
            <Button
              onClick={() => createMutation.mutate()}
              disabled={!name || !email || createMutation.isPending}
            >
              {createMutation.isPending ? t('saving') : t('saveRule')}
            </Button>
          </CardContent>
        </Card>

        {query.isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : reports.length === 0 ? (
          <EmptyState message={t('noScheduledReports')} />
        ) : (
          <div className="space-y-3">
            {reports.map((report) => (
              <Card key={report.id}>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div>
                    <p className="font-medium">{report.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {report.frequency} · {report.format} · {report.email} ·{' '}
                      {report.enabled ? t('enabled') : t('disabled')}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => toggleMutation.mutate(report.id)}>
                      {t('toggleRule')}
                    </Button>
                    <Button variant="destructive" size="sm" onClick={() => deleteMutation.mutate(report.id)}>
                      {t('deleteRule')}
                    </Button>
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
