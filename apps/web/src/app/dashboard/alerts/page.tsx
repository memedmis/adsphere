'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { useTranslation } from '@/hooks/use-translation';

const ALERT_TYPES = [
  'CTR_DROP',
  'CPC_INCREASE',
  'SPEND_INCREASE',
  'CONVERSIONS_DROP',
  'CAMPAIGN_PAUSED',
  'BUDGET_EXHAUSTED',
] as const;

export default function AlertsPage() {
  const { t, alertType } = useTranslation();
  const token = getAccessToken();
  const queryClient = useQueryClient();
  const [type, setType] = useState<string>('CTR_DROP');
  const [threshold, setThreshold] = useState('10');

  const orgsQuery = useQuery({
    queryKey: ['organizations'],
    queryFn: () => api.getOrganizations(token!),
    enabled: Boolean(token),
  });

  const orgId = orgsQuery.data?.[0]?.id;

  const rulesQuery = useQuery({
    queryKey: ['alert-rules', orgId],
    queryFn: () => api.getAlertRules(orgId!, token!),
    enabled: Boolean(token && orgId),
  });

  const alertsQuery = useQuery({
    queryKey: ['alerts', orgId],
    queryFn: () => api.getAlerts(orgId!, token!),
    enabled: Boolean(token && orgId),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.createAlertRule(orgId!, token!, {
        type,
        threshold: parseFloat(threshold),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alert-rules', orgId] });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (ruleId: string) => api.toggleAlertRule(ruleId, token!),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['alert-rules', orgId] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (ruleId: string) => api.deleteAlertRule(ruleId, token!),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['alert-rules', orgId] }),
  });

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{t('alertsTitle')}</h1>
          <p className="text-muted-foreground mt-1">{t('alertsSubtitle')}</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t('createAlertRule')}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3 items-end">
            <div className="space-y-1">
              <label className="text-sm font-medium">{t('alertType')}</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="h-10 rounded-md border bg-background px-3 text-sm block"
              >
                {ALERT_TYPES.map((alertTypeValue) => (
                  <option key={alertTypeValue} value={alertTypeValue}>
                    {alertType(alertTypeValue)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">{t('threshold')}</label>
              <Input
                type="number"
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
                className="w-32"
              />
            </div>
            <Button
              onClick={() => createMutation.mutate()}
              disabled={!orgId || createMutation.isPending}
            >
              {createMutation.isPending ? t('saving') : t('saveRule')}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('alertRules')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {rulesQuery.data?.map((rule) => (
              <div
                key={String(rule.id)}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm"
              >
                <div>
                  <p className="font-medium">{alertType(String(rule.type))}</p>
                  <p className="text-muted-foreground">
                    {t('threshold')}: {String(rule.threshold)} ·{' '}
                    {rule.enabled ? t('enabled') : t('disabled')}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => toggleMutation.mutate(String(rule.id))}
                  >
                    {t('toggleRule')}
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => deleteMutation.mutate(String(rule.id))}
                  >
                    {t('deleteRule')}
                  </Button>
                </div>
              </div>
            ))}
            {!rulesQuery.data?.length && (
              <p className="text-sm text-muted-foreground text-center py-4">{t('noAlerts')}</p>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-4">
          {alertsQuery.data?.map((event) => (
            <Card key={String(event.id)}>
              <CardHeader>
                <CardTitle className="text-base">
                  {alertType(String((event.rule as { type?: string })?.type || ''))}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm space-y-2">
                <p>{String(event.message)}</p>
                <p className="text-muted-foreground">{String(event.createdAt)}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </DashboardShell>
  );
}
