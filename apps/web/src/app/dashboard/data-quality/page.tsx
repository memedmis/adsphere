'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { useTranslation } from '@/hooks/use-translation';

type QualityCheck = {
  id: string;
  label: string;
  severity: 'ok' | 'warning' | 'critical';
  message: string;
  recommendation?: string;
  value?: number | string;
};

type QualityReport = {
  score: number;
  checkedAt: string;
  checks: QualityCheck[];
  summary: { ok: number; warning: number; critical: number };
};

function severityClass(severity: QualityCheck['severity']) {
  if (severity === 'critical') return 'border-red-200 bg-red-50/60 dark:border-red-900 dark:bg-red-950/30';
  if (severity === 'warning') return 'border-amber-200 bg-amber-50/60 dark:border-amber-900 dark:bg-amber-950/30';
  return 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/30';
}

export default function DataQualityPage() {
  const { t } = useTranslation();
  const token = getAccessToken();
  const queryClient = useQueryClient();

  const orgsQuery = useQuery({
    queryKey: ['organizations'],
    queryFn: () => api.getOrganizations(token!),
    enabled: Boolean(token),
  });

  const orgId = orgsQuery.data?.[0]?.id;

  const reportQuery = useQuery({
    queryKey: ['data-quality', orgId],
    queryFn: () => api.getDataQualityReport(orgId!, token!),
    enabled: Boolean(token && orgId),
  });

  const runMutation = useMutation({
    mutationFn: () => api.runDataQualityCheck(orgId!, token!),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['data-quality', orgId] }),
  });

  const report = reportQuery.data as QualityReport | null | undefined;

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">{t('dataQualityTitle')}</h1>
            <p className="text-muted-foreground mt-1">{t('dataQualitySubtitle')}</p>
          </div>
          <Button onClick={() => runMutation.mutate()} disabled={runMutation.isPending || !orgId}>
            <RefreshCw className={`mr-2 h-4 w-4 ${runMutation.isPending ? 'animate-spin' : ''}`} />
            {t('dataQualityRun')}
          </Button>
        </div>

        {runMutation.error && (
          <p className="text-sm text-destructive">
            {runMutation.error instanceof Error ? runMutation.error.message : t('loginFailed')}
          </p>
        )}

        {!report && !reportQuery.isLoading && (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              {t('dataQualityNoReport')}
            </CardContent>
          </Card>
        )}

        {report && (
          <>
            <Card>
              <CardHeader>
                <CardTitle>{t('dataQualityScore')}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap items-end gap-6">
                <p className="text-5xl font-semibold">{report.score}</p>
                <div className="text-sm text-muted-foreground space-y-1">
                  <p>
                    {t('dataQualityOk')}: {report.summary.ok} · {t('dataQualityWarning')}:{' '}
                    {report.summary.warning} · {t('dataQualityCritical')}: {report.summary.critical}
                  </p>
                  <p>{new Date(report.checkedAt).toLocaleString()}</p>
                </div>
              </CardContent>
            </Card>

            <div className="grid gap-4">
              {report.checks.map((check) => (
                <Card key={check.id} className={severityClass(check.severity)}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">{check.label}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <p className="text-sm">{check.message}</p>
                    {check.recommendation && (
                      <p className="text-xs text-muted-foreground">{check.recommendation}</p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </>
        )}
      </div>
    </DashboardShell>
  );
}
