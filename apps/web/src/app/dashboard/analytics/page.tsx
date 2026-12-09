'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { DataAvailabilityBanner } from '@/components/dashboard/data-availability-banner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SpendChart } from '@/components/dashboard/spend-chart';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { useTranslation } from '@/hooks/use-translation';
import { pickGa4Account } from '@/lib/demo-accounts';
import { getGa4Availability } from '@/lib/connection-status';
import { useOrganization } from '@/components/providers/organization-provider';

export default function AnalyticsPage() {
  const { t } = useTranslation();
  const token = getAccessToken();
  const { organization } = useOrganization();

  const orgsQuery = useQuery({
    queryKey: ['organizations'],
    queryFn: () => api.getOrganizations(token!),
    enabled: Boolean(token) && !organization,
  });

  const accounts = organization?.connectedAccounts ?? orgsQuery.data?.[0]?.connectedAccounts ?? [];
  const ga4Availability = useMemo(() => getGa4Availability(accounts), [accounts]);
  const ga4Account = pickGa4Account(accounts);
  const metaAccount = accounts.find((a) => a.provider === 'META_ADS');
  const clarityAccount = accounts.find((a) => a.provider === 'CLARITY');
  const metricaAccount = accounts.find((a) => a.provider === 'YANDEX_METRICA');

  const ga4Query = useQuery({
    queryKey: ['ga4-metrics', ga4Account?.id],
    queryFn: () => api.getGa4Metrics(ga4Account!.id, token!),
    enabled: Boolean(token && ga4Account?.id),
  });

  const metaQuery = useQuery({
    queryKey: ['meta-campaigns', metaAccount?.id],
    queryFn: () => api.getMetaCampaigns(metaAccount!.id, token!),
    enabled: Boolean(token && metaAccount?.id),
  });

  const clarityQuery = useQuery({
    queryKey: ['clarity-metrics', clarityAccount?.id],
    queryFn: () => api.getClarityMetrics(clarityAccount!.id, token!),
    enabled: Boolean(token && clarityAccount?.id),
  });

  const metricaQuery = useQuery({
    queryKey: ['metrica-metrics', metricaAccount?.id],
    queryFn: () => api.getMetricaMetrics(metricaAccount!.id, token!),
    enabled: Boolean(token && metricaAccount?.id),
  });

  const reportQuery = useQuery({
    queryKey: ['report-summary', organization?.id ?? orgsQuery.data?.[0]?.id],
    queryFn: () => api.getReportSummary((organization?.id ?? orgsQuery.data![0].id)!, token!),
    enabled: Boolean(token && (organization?.id ?? orgsQuery.data?.[0]?.id)),
  });

  const metrics = ga4Query.data?.metrics || [];
  const ga4Categories = metrics.map((m) => String(m.date));
  const sessions = metrics.map((m) => Number(m.sessions || 0));
  const users = metrics.map((m) => Number(m.users || 0));

  const metaCampaigns = metaQuery.data || [];
  const metaCategories = metaCampaigns.map((c) => String(c.campaignName || c.name || ''));
  const metaSpend = metaCampaigns.map((c) => Number(c.spend || 0));
  const metaReach = metaCampaigns.map((c) => Number(c.reach || 0));

  const clarityMetrics = clarityQuery.data || [];
  const clarityCategories = clarityMetrics.map((m) => String(m.date));
  const claritySessions = clarityMetrics.map((m) => Number(m.sessions || 0));
  const clarityDeadClicks = clarityMetrics.map((m) => Number(m.deadClicks || 0));

  const metricaMetrics = metricaQuery.data || [];
  const metricaCategories = metricaMetrics.map((m) => String(m.date));
  const metricaVisits = metricaMetrics.map((m) => Number(m.visits || 0));
  const metricaUsers = metricaMetrics.map((m) => Number(m.users || 0));
  const metricaGoals = metricaMetrics.map((m) => Number(m.goalReaches || 0));

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{t('analyticsTitle')}</h1>
          <p className="text-muted-foreground mt-1">{t('analyticsSubtitle')}</p>
        </div>

        {ga4Availability.reason && (
          <DataAvailabilityBanner
            reason={ga4Availability.reason}
            syncError={ga4Availability.syncError}
          />
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{t('ga4SessionsUsers')}</CardTitle>
            </CardHeader>
            <CardContent>
              {ga4Account && ga4Categories.length ? (
                <SpendChart categories={ga4Categories} spend={sessions} clicks={users} />
              ) : (
                <p className="text-sm text-muted-foreground">
                  {ga4Availability.reason ? t('dataBannerNoGa4') : t('connectGa4Hint')}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t('metaSpendReach')}</CardTitle>
            </CardHeader>
            <CardContent>
              {metaAccount && metaCategories.length ? (
                <SpendChart categories={metaCategories} spend={metaSpend} clicks={metaReach} />
              ) : (
                <p className="text-sm text-muted-foreground">{t('noChartData')}</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t('claritySessions')}</CardTitle>
            </CardHeader>
            <CardContent>
              {clarityAccount && clarityCategories.length ? (
                <SpendChart
                  categories={clarityCategories}
                  spend={claritySessions}
                  clicks={clarityDeadClicks}
                />
              ) : (
                <p className="text-sm text-muted-foreground">{t('noChartData')}</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t('metricaVisitsUsers')}</CardTitle>
            </CardHeader>
            <CardContent>
              {metricaAccount && metricaCategories.length ? (
                <SpendChart categories={metricaCategories} spend={metricaVisits} clicks={metricaUsers} />
              ) : (
                <p className="text-sm text-muted-foreground">{t('noChartData')}</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t('metricaGoals')}</CardTitle>
            </CardHeader>
            <CardContent>
              {metricaAccount && metricaCategories.length ? (
                <SpendChart categories={metricaCategories} spend={metricaGoals} clicks={metricaVisits} />
              ) : (
                <p className="text-sm text-muted-foreground">{t('noChartData')}</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t('unifiedSummary')}</CardTitle>
            </CardHeader>
            <CardContent>
              <pre className="text-xs overflow-auto max-h-80 bg-muted/40 rounded-lg p-4">
                {JSON.stringify(reportQuery.data, null, 2)}
              </pre>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}
