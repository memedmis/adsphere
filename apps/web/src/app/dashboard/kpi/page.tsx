'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
  Activity,
  CircleDollarSign,
  MousePointerClick,
  RefreshCw,
  Target,
  TrendingUp,
} from 'lucide-react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { MetricCard, ScoreRing } from '@/components/dashboard/metric-card';
import {
  DashboardHero,
  PageShell,
  SectionHeader,
} from '@/components/dashboard/page-shell';
import { DataAvailabilityBanner } from '@/components/dashboard/data-availability-banner';
import { EmptyState } from '@/components/dashboard/analytics-page-parts';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useOrganization } from '@/components/providers/organization-provider';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { useTranslation } from '@/hooks/use-translation';
import { formatCurrency, formatNumber, formatPercent } from '@/lib/utils';
import { useGoogleAdsDashboard } from '@/lib/google-ads-aggregate';
import { getGoogleAdsAvailability, shouldShowNoDataYet } from '@/lib/connection-status';

export default function LiveKpiPage() {
  const { t } = useTranslation();
  const { organizationId, organization } = useOrganization();
  const token = getAccessToken();
  const adsAvailability = useMemo(
    () => getGoogleAdsAvailability(organization?.connectedAccounts ?? []),
    [organization?.connectedAccounts],
  );

  const {
    metrics,
    isLoading: metricsLoading,
    isFetching: metricsFetching,
    refetch: refetchMetrics,
  } = useGoogleAdsDashboard(organization?.connectedAccounts, token, 'live-kpi', {
    refetchInterval: 30_000,
  });

  const roasQuery = useQuery({
    queryKey: ['live-kpi-roas', organizationId],
    queryFn: () => api.analyticsQuery('roas', organizationId, token!),
    enabled: Boolean(token && organizationId),
    refetchInterval: 30_000,
  });

  const scoreQuery = useQuery({
    queryKey: ['live-kpi-score', organizationId],
    queryFn: () => api.analyticsQuery('performance-score', organizationId, token!),
    enabled: Boolean(token && organizationId),
    refetchInterval: 60_000,
  });

  const alertsQuery = useQuery({
    queryKey: ['live-kpi-alerts', organizationId],
    queryFn: () => api.getAlerts(organizationId, token!),
    enabled: Boolean(token && organizationId),
    refetchInterval: 60_000,
  });

  const roas = roasQuery.data as Record<string, number> | undefined;
  const score = scoreQuery.data as { totalScore?: number } | undefined;
  const alerts = (alertsQuery.data || []) as Array<Record<string, unknown>>;
  const loading = metricsLoading || roasQuery.isLoading || scoreQuery.isLoading;
  const refreshing = metricsFetching || roasQuery.isFetching;
  const noDataYet = shouldShowNoDataYet(
    adsAvailability,
    Boolean(
      metrics &&
        (metrics.totalSpend > 0 ||
          metrics.totalClicks > 0 ||
          (metrics.activeCampaigns ?? 0) > 0),
    ),
    loading,
  );

  return (
    <DashboardShell>
      <PageShell fullWidth>
        <DashboardHero
          title={t('liveKpiTitle')}
          subtitle={t('liveKpiSubtitle')}
          badge={
            refreshing ? t('liveKpiRefreshing') : t('liveKpiLive')
          }
          actions={
            <button
              type="button"
              onClick={() => {
                refetchMetrics();
                roasQuery.refetch();
                scoreQuery.refetch();
              }}
              className="inline-flex h-9 items-center rounded-lg border bg-background px-3 text-sm font-medium shadow-sm transition-colors hover:bg-accent"
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              {t('retry')}
            </button>
          }
        />

        {organization && adsAvailability.reason && (
          <DataAvailabilityBanner
            reason={adsAvailability.reason}
            syncError={adsAvailability.syncError}
          />
        )}

        {organization && !adsAvailability.reason && noDataYet && (
          <DataAvailabilityBanner reason="no_data_yet" />
        )}

        <section className="space-y-4">
          <SectionHeader title={t('liveKpiCoreMetrics')} description={t('liveKpiCoreMetricsDesc')} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              title={t('totalSpend')}
              value={formatCurrency(metrics?.totalSpend || 0)}
              icon={CircleDollarSign}
              accent="primary"
              loading={loading}
            />
            <MetricCard
              title={t('totalClicks')}
              value={formatNumber(metrics?.totalClicks || 0)}
              icon={MousePointerClick}
              accent="chart-2"
              loading={loading}
            />
            <MetricCard
              title={t('conversions')}
              value={formatNumber(metrics?.conversions || 0)}
              icon={Target}
              accent="chart-3"
              loading={loading}
            />
            <MetricCard
              title={t('roas')}
              value={`${(roas?.roas || 0).toFixed(2)} ${t('roasMultiple')}`}
              icon={TrendingUp}
              accent="chart-4"
              loading={loading}
            />
          </div>
        </section>

        <div className="grid gap-3 lg:grid-cols-[1fr_280px]">
          <Card className="shadow-card">
            <CardContent className="p-4 sm:p-6">
              <SectionHeader title={t('googleAdsMetrics')} />
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <MetricCard compact title={t('impressions')} value={formatNumber(metrics?.totalImpressions || 0)} loading={loading} />
                <MetricCard compact title={t('ctr')} value={formatPercent(metrics?.ctr || 0)} loading={loading} />
                <MetricCard compact title={t('cpc')} value={formatCurrency(metrics?.cpc || 0)} loading={loading} />
                <MetricCard compact title={t('cpm')} value={formatCurrency(metrics?.cpm || 0)} loading={loading} />
                <MetricCard compact title={t('costPerConversion')} value={formatCurrency(metrics?.costPerConversion || 0)} loading={loading} />
                <MetricCard compact title={t('activeCampaigns')} value={formatNumber(metrics?.activeCampaigns || 0)} loading={loading} />
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardContent className="flex h-full flex-col items-center justify-center p-6">
              <SectionHeader title={t('performanceScore')} />
              <div className="mt-6">
                <ScoreRing score={score?.totalScore ?? 0} loading={loading} label={`/100`} />
              </div>
              <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
                <Activity className="h-3.5 w-3.5 text-primary" />
                {t('liveKpiAutoRefresh')}
              </div>
            </CardContent>
          </Card>
        </div>

        <section className="space-y-4">
          <SectionHeader title={t('liveKpiAlerts')} description={t('liveKpiAlertsDesc')} />
          {alertsQuery.isLoading ? (
            <Card><CardContent className="p-6 text-sm text-muted-foreground">{t('loading')}</CardContent></Card>
          ) : alerts.length === 0 ? (
            <EmptyState message={t('noAlerts')} />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {alerts.slice(0, 4).map((alert, index) => (
                <Card key={String(alert.id || index)}>
                  <CardContent className="flex items-start justify-between gap-3 p-4">
                    <div>
                      <p className="font-medium">{String(alert.title || alert.type || t('alertsTitle'))}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{String(alert.message || '—')}</p>
                    </div>
                    <Badge variant="muted">{String(alert.type || 'ALERT')}</Badge>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
          <Link href="/dashboard/alerts" className="inline-flex text-sm font-medium text-primary hover:underline">
            {t('liveKpiViewAllAlerts')} →
          </Link>
        </section>
      </PageShell>
    </DashboardShell>
  );
}
