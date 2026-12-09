'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
  BarChart3,
  CircleDollarSign,
  LineChart,
  Megaphone,
  MousePointerClick,
  Plug,
  Target,
  TrendingUp,
} from 'lucide-react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { MetricCard, ScoreRing } from '@/components/dashboard/metric-card';
import {
  DashboardHero,
  PageShell,
  QuickLinkCard,
  SectionHeader,
} from '@/components/dashboard/page-shell';
import { DataAvailabilityBanner } from '@/components/dashboard/data-availability-banner';
import { Card, CardContent } from '@/components/ui/card';
import { useOrganization } from '@/components/providers/organization-provider';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { useTranslation } from '@/hooks/use-translation';
import { formatCurrency, formatNumber, formatPercent } from '@/lib/utils';
import { useGoogleAdsDashboard } from '@/lib/google-ads-aggregate';
import { getGoogleAdsAvailability, shouldShowNoDataYet } from '@/lib/connection-status';

export default function DashboardPage() {
  const { t } = useTranslation();
  const { organizationId, organization } = useOrganization();
  const token = getAccessToken();

  const adsAvailability = useMemo(
    () => getGoogleAdsAvailability(organization?.connectedAccounts ?? []),
    [organization?.connectedAccounts],
  );

  const {
    adsAccounts,
    metrics,
    isLoading: metricsLoading,
    hasAccounts,
  } = useGoogleAdsDashboard(organization?.connectedAccounts, token);

  const roasQuery = useQuery({
    queryKey: ['analytics', 'roas', organizationId],
    queryFn: () => api.analyticsQuery('roas', organizationId, token!),
    enabled: Boolean(token && organizationId),
  });

  const forecastQuery = useQuery({
    queryKey: ['analytics', 'budget-forecast', organizationId],
    queryFn: () => api.analyticsQuery('budget-forecast', organizationId, token!),
    enabled: Boolean(token && organizationId),
  });

  const scoreQuery = useQuery({
    queryKey: ['analytics', 'performance-score', organizationId],
    queryFn: () => api.analyticsQuery('performance-score', organizationId, token!),
    enabled: Boolean(token && organizationId),
  });

  const roas = roasQuery.data as Record<string, number> | undefined;
  const forecast = forecastQuery.data as Record<string, number | null> | undefined;
  const score = scoreQuery.data as { totalScore?: number } | undefined;

  const loading =
    metricsLoading || roasQuery.isLoading || forecastQuery.isLoading || scoreQuery.isLoading;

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

  const orgName = organization?.name || t('dashboardTitle');

  return (
    <DashboardShell>
      <PageShell fullWidth>
        <DashboardHero
          title={orgName}
          subtitle={t('dashboardSubtitle')}
          badge={hasAccounts ? t('googleAdsAccounts') : t('setupStepPending')}
          actions={
            <>
              <Link
                href="/dashboard/integrations"
                className="inline-flex h-9 items-center rounded-lg border bg-background px-3 text-sm font-medium shadow-sm transition-colors hover:bg-accent"
              >
                <Plug className="mr-2 h-4 w-4" />
                {t('integrations')}
              </Link>
              <Link
                href="/dashboard/analytics"
                className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                <LineChart className="mr-2 h-4 w-4" />
                {t('analytics')}
              </Link>
            </>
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
          <SectionHeader title={t('googleAdsMetrics')} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-4">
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
              subtitle={t('roasSubtitle')}
              value={`${(roas?.roas || 0).toFixed(2)} ${t('roasMultiple')}`}
              icon={TrendingUp}
              accent="chart-4"
              loading={loading}
            />
          </div>
        </section>

        <div className="grid gap-3 xl:grid-cols-4">
          <Card className="shadow-card xl:col-span-3">
            <CardContent className="p-4 sm:p-6">
              <SectionHeader title={t('googleAdsMetrics')} description={t('syncDataGoogleAds')} />
              <div className="mt-4 grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6">
                <MetricCard
                  compact
                  title={t('impressions')}
                  value={formatNumber(metrics?.totalImpressions || 0)}
                  accent="muted"
                  loading={loading}
                />
                <MetricCard compact title={t('ctr')} value={formatPercent(metrics?.ctr || 0)} accent="muted" loading={loading} />
                <MetricCard compact title={t('cpc')} value={formatCurrency(metrics?.cpc || 0)} accent="muted" loading={loading} />
                <MetricCard compact title={t('cpm')} value={formatCurrency(metrics?.cpm || 0)} accent="muted" loading={loading} />
                <MetricCard
                  compact
                  title={t('costPerConversion')}
                  value={formatCurrency(metrics?.costPerConversion || 0)}
                  accent="muted"
                  loading={loading}
                />
                <MetricCard
                  compact
                  title={t('activeCampaigns')}
                  value={formatNumber(metrics?.activeCampaigns || 0)}
                  accent="muted"
                  loading={loading}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardContent className="flex h-full flex-col items-center justify-center p-6">
              <SectionHeader title={t('performanceScore')} />
              <div className="mt-6">
                <ScoreRing score={score?.totalScore ?? 0} loading={loading} label={`/100 ${t('performanceScore')}`} />
              </div>
            </CardContent>
          </Card>
        </div>

        <section className="space-y-4">
          <SectionHeader title={t('roasPanel')} description={t('roasPanelDesc')} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-4">
            <MetricCard
              title={t('conversionRevenue')}
              subtitle={t('revenueSubtitle')}
              value={formatCurrency(roas?.revenue || 0)}
              icon={BarChart3}
              accent="chart-3"
              loading={loading}
            />
            <MetricCard
              title={t('profit')}
              subtitle={t('profitSubtitle')}
              value={formatCurrency(roas?.profit || 0)}
              accent="chart-2"
              loading={loading}
            />
            <MetricCard
              title={t('roas')}
              subtitle={t('roasSubtitle')}
              value={`${(roas?.roas || 0).toFixed(2)} ${t('roasMultiple')}`}
              accent="chart-4"
              loading={loading}
            />
            <MetricCard
              title={t('roi')}
              subtitle={t('roiSubtitle')}
              value={formatPercent(roas?.roi || 0)}
              accent="chart-5"
              loading={loading}
            />
          </div>
        </section>

        <section className="space-y-4">
          <SectionHeader title={t('budgetForecast')} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-4">
            <MetricCard
              title={t('remainingBudget')}
              value={formatCurrency(forecast?.remainingBudget || 0)}
              accent="primary"
              loading={loading}
            />
            <MetricCard
              title={t('projectedMonthlySpend')}
              value={formatCurrency(forecast?.projectedMonthlySpend || 0)}
              accent="chart-2"
              loading={loading}
            />
            <MetricCard
              title={t('projectedConversions')}
              value={formatNumber(forecast?.projectedConversions || 0)}
              accent="chart-3"
              loading={loading}
            />
            <MetricCard
              title={t('daysUntilBudgetExhausted')}
              value={forecast?.daysUntilBudgetExhausted != null ? String(forecast.daysUntilBudgetExhausted) : '—'}
              accent="chart-5"
              loading={loading}
            />
          </div>
        </section>

        <section className="space-y-4">
          <SectionHeader title={t('navOverview')} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <QuickLinkCard
              href="/dashboard/campaigns"
              title={t('campaigns')}
              description={t('syncDataGoogleAds')}
              icon={Megaphone}
            />
            <QuickLinkCard
              href="/dashboard/analytics"
              title={t('analytics')}
              description={t('syncDataGa4')}
              icon={LineChart}
            />
          </div>
        </section>
      </PageShell>
    </DashboardShell>
  );
}
