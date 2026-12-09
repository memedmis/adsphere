'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
  Bell,
  CalendarClock,
  CircleDollarSign,
  MousePointerClick,
  Target,
  TrendingUp,
} from 'lucide-react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { MetricCard } from '@/components/dashboard/metric-card';
import {
  DashboardHero,
  PageShell,
  SectionHeader,
} from '@/components/dashboard/page-shell';
import { DataAvailabilityBanner } from '@/components/dashboard/data-availability-banner';
import { EmptyState, LoadingCard } from '@/components/dashboard/analytics-page-parts';
import { ApexChart } from '@/components/dashboard/analytics-charts';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useOrganization } from '@/components/providers/organization-provider';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { useTranslation } from '@/hooks/use-translation';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { getGoogleAdsAvailability } from '@/lib/connection-status';

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

type HourlyRow = {
  hour: number;
  spend: number;
  clicks: number;
  conversions: number;
};

export default function TodayStatusPage() {
  const { t } = useTranslation();
  const { organizationId, organization } = useOrganization();
  const token = getAccessToken();
  const adsAvailability = useMemo(
    () => getGoogleAdsAvailability(organization?.connectedAccounts ?? []),
    [organization?.connectedAccounts],
  );
  const today = todayIso();

  const hourlyQuery = useQuery({
    queryKey: ['today-hourly', organizationId, today],
    queryFn: () =>
      api.analyticsQuery('hourly', organizationId, token!, {
        startDate: today,
        endDate: today,
      }),
    enabled: Boolean(token && organizationId),
    refetchInterval: 60_000,
  });

  const notificationsQuery = useQuery({
    queryKey: ['today-notifications', organizationId],
    queryFn: () => api.getNotifications(organizationId, token!, true),
    enabled: Boolean(token && organizationId),
  });

  const healthQuery = useQuery({
    queryKey: ['today-health', organizationId],
    queryFn: () => api.getHealthScore(organizationId, token!),
    enabled: Boolean(token && organizationId),
  });

  const hourly = ((hourlyQuery.data as { hourly?: HourlyRow[] } | undefined)?.hourly || []) as HourlyRow[];
  const notifications = (notificationsQuery.data || []) as Array<{
    id: string;
    title: string;
    message: string;
    createdAt: string;
  }>;
  const health = healthQuery.data as { score?: number } | undefined;

  const totals = useMemo(
    () =>
      hourly.reduce(
        (acc, row) => ({
          spend: acc.spend + (row.spend || 0),
          clicks: acc.clicks + (row.clicks || 0),
          conversions: acc.conversions + (row.conversions || 0),
        }),
        { spend: 0, clicks: 0, conversions: 0 },
      ),
    [hourly],
  );

  const chartSeries = useMemo(
    () => [
      {
        name: t('totalSpend'),
        data: Array.from({ length: 24 }, (_, hour) => {
          const row = hourly.find((item) => item.hour === hour);
          return { x: `${hour}:00`, y: row?.spend || 0 };
        }),
      },
    ],
    [hourly, t],
  );

  const hasData = hourly.some((row) => row.spend > 0 || row.clicks > 0);
  const loading = hourlyQuery.isLoading;

  return (
    <DashboardShell>
      <PageShell fullWidth>
        <DashboardHero
          title={t('todayStatusTitle')}
          subtitle={t('todayStatusSubtitle')}
          badge={new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
          actions={
            <Link
              href="/dashboard/notifications"
              className="inline-flex h-9 items-center rounded-lg border bg-background px-3 text-sm font-medium shadow-sm transition-colors hover:bg-accent"
            >
              <Bell className="mr-2 h-4 w-4" />
              {t('notifications')}
              {notifications.length > 0 && (
                <Badge className="ml-2" variant="default">
                  {notifications.length}
                </Badge>
              )}
            </Link>
          }
        />

        {organization && adsAvailability.reason && (
          <DataAvailabilityBanner
            reason={adsAvailability.reason}
            syncError={adsAvailability.syncError}
          />
        )}

        <section className="space-y-4">
          <SectionHeader title={t('todayStatusSummary')} description={t('todayStatusSummaryDesc')} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              title={t('todaySpend')}
              value={formatCurrency(totals.spend)}
              icon={CircleDollarSign}
              accent="primary"
              loading={loading}
            />
            <MetricCard
              title={t('todayClicks')}
              value={formatNumber(totals.clicks)}
              icon={MousePointerClick}
              accent="chart-2"
              loading={loading}
            />
            <MetricCard
              title={t('todayConversions')}
              value={formatNumber(totals.conversions)}
              icon={Target}
              accent="chart-3"
              loading={loading}
            />
            <MetricCard
              title={t('healthScore')}
              value={health?.score != null ? `${health.score}/100` : '—'}
              icon={TrendingUp}
              accent="chart-4"
              loading={healthQuery.isLoading}
            />
          </div>
        </section>

        <section className="space-y-4">
          <SectionHeader title={t('todayHourlyTrend')} description={t('todayHourlyTrendDesc')} />
          {loading ? (
            <LoadingCard />
          ) : !hasData ? (
            <EmptyState message={t('todayNoData')} />
          ) : (
            <Card className="shadow-card">
              <CardContent className="p-4 sm:p-6">
                <ApexChart
                  type="area"
                  height={320}
                  series={chartSeries}
                  options={{
                    chart: { toolbar: { show: false } },
                    xaxis: { type: 'category' },
                    yaxis: {
                      labels: {
                        formatter: (value: number) => formatCurrency(value),
                      },
                    },
                    tooltip: {
                      y: {
                        formatter: (value: number) => formatCurrency(value),
                      },
                    },
                  }}
                />
              </CardContent>
            </Card>
          )}
        </section>

        <div className="grid gap-3 lg:grid-cols-2">
          <Card className="shadow-card">
            <CardContent className="p-4 sm:p-6">
              <SectionHeader title={t('todayUnreadNotifications')} />
              {notificationsQuery.isLoading ? (
                <p className="mt-4 text-sm text-muted-foreground">{t('loading')}</p>
              ) : notifications.length === 0 ? (
                <EmptyState message={t('noNotifications')} />
              ) : (
                <div className="mt-4 space-y-3">
                  {notifications.slice(0, 5).map((item) => (
                    <div key={item.id} className="rounded-xl border bg-muted/15 p-3">
                      <p className="text-sm font-medium">{item.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{item.message}</p>
                      <p className="mt-2 text-[11px] text-muted-foreground">
                        {new Date(item.createdAt).toLocaleTimeString()}
                      </p>
                    </div>
                  ))}
                  <Link href="/dashboard/notifications" className="inline-flex text-sm font-medium text-primary hover:underline">
                    {t('todayViewNotifications')} →
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardContent className="p-4 sm:p-6">
              <SectionHeader title={t('todayQuickActions')} />
              <div className="mt-4 grid gap-3">
                <Link
                  href="/dashboard/hourly"
                  className="flex items-center gap-3 rounded-xl border p-4 transition-colors hover:border-primary/30 hover:bg-primary/5"
                >
                  <CalendarClock className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-sm font-medium">{t('hourlyTitle')}</p>
                    <p className="text-xs text-muted-foreground">{t('hourlySubtitle')}</p>
                  </div>
                </Link>
                <Link
                  href="/dashboard/kpi"
                  className="flex items-center gap-3 rounded-xl border p-4 transition-colors hover:border-primary/30 hover:bg-primary/5"
                >
                  <TrendingUp className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-sm font-medium">{t('liveKpiTitle')}</p>
                    <p className="text-xs text-muted-foreground">{t('liveKpiSubtitle')}</p>
                  </div>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </PageShell>
    </DashboardShell>
  );
}
