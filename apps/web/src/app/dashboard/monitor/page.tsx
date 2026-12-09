'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Plus, Radar } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { EmptyState, LoadingCard, PageHeader } from '@/components/dashboard/analytics-page-parts';
import { ApexChart, formatChartAxisDate, formatChartTooltipDate } from '@/components/dashboard/analytics-charts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useOrganization } from '@/components/providers/organization-provider';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api, ApiError } from '@/lib/api';
import {
  MonitorFeedback,
  MonitorScoreCard,
  MonitorStatCard,
  MonitorStatusDot,
  formatMonitorDate,
} from './components/monitor-parts';
import { MonitorRunCheckButton } from './components/monitor-run-check-button';
import { MonitorTelegramSettings } from './components/monitor-telegram-settings';
import { MonitorSiteCard, type MonitorSiteRow } from './components/monitor-site-card';

type MonitorSite = MonitorSiteRow & {
  monitoringActive: boolean;
  alertCount: number;
};

type DashboardData = {
  totalSites: number;
  activeSites: number;
  activeAlerts: number;
  averageScore: number;
  sites: MonitorSite[];
  recentChecks: Array<{
    id: string;
    status: string;
    userMessage?: string;
    createdAt: string;
    pageUrl?: string;
    monitorSite?: { name: string; url: string };
  }>;
};

export default function MonitorPage() {
  const { t } = useTranslation();
  const { organizationId, isLoading: orgLoading } = useOrganization();
  const token = getAccessToken();
  const queryClient = useQueryClient();
  const [newUrl, setNewUrl] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [chartPeriod, setChartPeriod] = useState('7d');
  const [message, setMessage] = useState('');
  const [messageVariant, setMessageVariant] = useState<'info' | 'success' | 'error'>('info');
  const [checkingSiteId, setCheckingSiteId] = useState<string | null>(null);
  const canUseMonitor = Boolean(token && organizationId);

  function showSuccess(text: string) {
    setMessageVariant('success');
    setMessage(text);
  }

  function showError(error: unknown, fallback: string) {
    setMessageVariant('error');
    setMessage(error instanceof ApiError ? error.message : error instanceof Error ? error.message : fallback);
  }

  const query = useQuery({
    queryKey: ['monitor-dashboard', organizationId],
    queryFn: () => api.getMonitorDashboard(organizationId, token!) as Promise<DashboardData>,
    enabled: Boolean(token && organizationId),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

  const chartQuery = useQuery({
    queryKey: ['monitor-charts', organizationId, chartPeriod],
    queryFn: () =>
      api.getMonitorCharts(organizationId, chartPeriod, token!) as Promise<{
        points: Array<{ score: number; createdAt: string; monitorSite?: { name: string } }>;
      }>,
    enabled: Boolean(token && organizationId),
  });

  const chartOptions = useMemo(() => {
    const periodMode = chartPeriod === '24h' ? '24h' : chartPeriod === '7d' ? '7d' : '30d';
    const is24h = periodMode === '24h';
    const is7d = periodMode === '7d';
    return {
      chart: {
        type: 'area' as const,
        toolbar: { show: false },
        sparkline: { enabled: false },
        animations: { enabled: true },
      },
      stroke: { curve: 'smooth' as const, width: 2 },
      fill: { type: 'gradient' as const, gradient: { opacityFrom: 0.35, opacityTo: 0.05 } },
      xaxis: {
        type: 'datetime' as const,
        labels: {
          hideOverlappingLabels: true,
          datetimeUTC: false,
          formatter: (val: string) => formatChartAxisDate(Number(val), periodMode),
        },
        tickAmount: is24h ? 8 : is7d ? 7 : 10,
      },
      yaxis: { min: 0, max: 100 },
      colors: ['#18181b'],
      dataLabels: { enabled: false },
      tooltip: {
        x: {
          formatter: (val: number) => formatChartTooltipDate(val, periodMode),
        },
      },
    };
  }, [chartPeriod]);

  const chartSeries = useMemo(() => {
    const points = chartQuery.data?.points ?? [];
    return [
      {
        name: t('monitorAvgScore'),
        data: points.map((p) => ({
          x: new Date(p.createdAt).getTime(),
          y: p.score,
        })),
      },
    ];
  }, [chartQuery.data?.points, t]);

  const createMutation = useMutation({
    mutationFn: (url: string) => {
      if (!organizationId) {
        throw new Error('Organizasyon seçilmedi. Sayfayı yenileyip tekrar deneyin.');
      }
      return api.createMonitorSite(organizationId, url, token!);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['monitor-dashboard', organizationId] });
      setNewUrl('');
      setShowAdd(false);
      showSuccess('Site eklendi.');
    },
    onError: (e) => showError(e, 'Site eklenemedi.'),
  });

  const checkMutation = useMutation({
    mutationFn: (siteId: string) => api.checkMonitorSite(organizationId!, siteId, token!),
    onMutate: (siteId) => setCheckingSiteId(siteId),
    onSuccess: async (data, siteId) => {
      const msg =
        (data as { message?: string }).message ??
        (data as { queued?: boolean }).queued
          ? 'Kontrol kuyruğa alındı.'
          : 'Kontrol tamamlandı.';
      showSuccess(msg);
      await queryClient.refetchQueries({ queryKey: ['monitor-dashboard', organizationId] });
      queryClient.invalidateQueries({ queryKey: ['monitor-site', organizationId, siteId] });
      queryClient.invalidateQueries({ queryKey: ['monitor-alerts', organizationId] });
    },
    onError: (e) => showError(e, 'Kontrol başlatılamadı.'),
    onSettled: () => setCheckingSiteId(null),
  });

  const deleteMutation = useMutation({
    mutationFn: (siteId: string) => api.deleteMonitorSite(organizationId!, siteId, token!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['monitor-dashboard', organizationId] });
      showSuccess('Site silindi.');
    },
    onError: (e) => showError(e, 'Site silinemedi.'),
  });

  const testNotifMutation = useMutation({
    mutationFn: () => api.testMonitorNotification(organizationId!, token!),
    onSuccess: (data) => {
      const telegram = (data as { telegram?: { sent?: boolean } }).telegram;
      const telegramText = telegram?.sent ? ' Telegram testi gönderildi.' : telegram ? ' Telegram gönderilemedi.' : '';
      showSuccess(`Test bildirimi gönderildi.${telegramText}`);
    },
    onError: (e) => showError(e, 'Bildirim gönderilemedi.'),
  });

  const data = query.data;

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <PageHeader title={t('monitorTitle')} subtitle={t('monitorSubtitle')} />
          <div className="flex flex-wrap items-start gap-2">
            <MonitorRunCheckButton variant="outline" />
            <Button
              variant="outline"
              className="gap-2"
              disabled={testNotifMutation.isPending}
              onClick={() => testNotifMutation.mutate()}
            >
              <Bell className="h-4 w-4" />
              {t('monitorTestNotification')}
            </Button>
            <Button
              onClick={() => setShowAdd((v) => !v)}
              className="gap-2"
              disabled={orgLoading || !canUseMonitor}
            >
              <Plus className="h-4 w-4" />
              {t('monitorAddSite')}
            </Button>
          </div>
        </div>

        <MonitorFeedback message={message} variant={messageVariant} />

        {canUseMonitor && !query.isLoading && <MonitorTelegramSettings />}

        {showAdd && (
          <Card>
            <CardContent className="flex flex-wrap gap-3 py-4">
              <Input
                placeholder="https://example.com"
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                className="max-w-md"
                disabled={!canUseMonitor}
              />
              <Button
                disabled={!canUseMonitor || !newUrl.trim() || createMutation.isPending}
                onClick={() => createMutation.mutate(newUrl.trim())}
              >
                {t('monitorAddSite')}
              </Button>
            </CardContent>
          </Card>
        )}

        {orgLoading ? (
          <LoadingCard />
        ) : !canUseMonitor ? (
          <MonitorFeedback
            message="Organizasyon bilgisi yüklenemedi. Çıkış yapıp tekrar giriş yapın veya sayfayı yenileyin."
            variant="error"
          />
        ) : query.isLoading ? (
          <LoadingCard />
        ) : query.isError ? (
          <MonitorFeedback
            message="Ads Monitor verileri yüklenemedi. API sunucusunun çalıştığını kontrol edin."
            variant="error"
          />
        ) : !data?.sites?.length ? (
          <EmptyState message={t('monitorEmpty')} />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MonitorScoreCard score={data.averageScore} label={t('monitorAvgScore')} />
              <MonitorStatCard title={t('monitorTotalSites')} value={data.totalSites} />
              <MonitorStatCard
                title={t('monitorActiveSites')}
                value={data.activeSites}
                subtitle={t('monitorActiveSitesHint')}
              />
              <Link href="/dashboard/monitor/alerts" className="block transition-opacity hover:opacity-90">
                <MonitorStatCard
                  title={t('monitorActiveAlerts')}
                  value={data.activeAlerts}
                  subtitle={data.activeAlerts > 0 ? t('monitorAlertsLinkHint') : t('monitorNoActiveAlertsShort')}
                />
              </Link>
            </div>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>{t('monitorChartTitle')}</CardTitle>
                <div className="flex gap-2">
                  {(['24h', '7d', '30d'] as const).map((p) => (
                    <Button
                      key={p}
                      size="sm"
                      variant={chartPeriod === p ? 'default' : 'outline'}
                      onClick={() => setChartPeriod(p)}
                    >
                      {p}
                    </Button>
                  ))}
                </div>
              </CardHeader>
              <CardContent>
                {(chartQuery.data?.points?.length ?? 0) > 0 ? (
                  <ApexChart
                    key={chartPeriod}
                    type="area"
                    height={280}
                    options={chartOptions}
                    series={chartSeries}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground py-8 text-center">{t('noData')}</p>
                )}
              </CardContent>
            </Card>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Radar className="h-5 w-5" />
                    {t('monitorSites')}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {data.sites.map((site, index) => (
                    <MonitorSiteCard
                      key={site.id}
                      site={site}
                      index={index}
                      checking={checkingSiteId === site.id && checkMutation.isPending}
                      onCheck={() => checkMutation.mutate(site.id)}
                      onDelete={() => {
                        if (window.confirm(`${site.name} sitesini silmek istediğinize emin misiniz?`)) {
                          deleteMutation.mutate(site.id);
                        }
                      }}
                      runCheckLabel={t('monitorRunCheck')}
                    />
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <CardTitle>{t('monitorRecentChecks')}</CardTitle>
                  <Link href="/dashboard/monitor/alerts">
                    <Button variant="outline" size="sm">
                      {t('monitorViewAllAlerts')}
                    </Button>
                  </Link>
                </CardHeader>
                <CardContent className="space-y-2">
                  {data.recentChecks.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t('noData')}</p>
                  ) : (
                    data.recentChecks.map((check) => {
                      const pageUrl = check.pageUrl ?? check.monitorSite?.url ?? '';
                      let pageLabel = pageUrl;
                      try {
                        const u = new URL(pageUrl);
                        pageLabel =
                          u.pathname === '/' || !u.pathname.replace(/\/+$/, '')
                            ? u.hostname
                            : `${u.hostname}${u.pathname.replace(/\/+$/, '')}`;
                      } catch {
                        /* keep raw */
                      }
                      return (
                        <div
                          key={check.id}
                          className="flex gap-3 rounded-lg border p-3 text-sm hover:bg-muted/30"
                        >
                          <MonitorStatusDot status={check.status} />
                          <div className="min-w-0 flex-1">
                            <p className="font-medium truncate font-mono text-xs">{pageLabel}</p>
                            <p className="mt-1 text-muted-foreground line-clamp-2">
                              {check.userMessage ?? check.status}
                            </p>
                            <p className="mt-1 flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                              <span>{check.monitorSite?.name}</span>
                              <span>·</span>
                              <span>{formatMonitorDate(check.createdAt)}</span>
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>
    </DashboardShell>
  );
}
