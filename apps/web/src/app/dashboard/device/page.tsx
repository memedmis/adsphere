'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Globe, Monitor, Smartphone, Tablet } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import {
  AnalyticsFiltersBar,
  EmptyState,
  LoadingCard,
  PageHeader,
} from '@/components/dashboard/analytics-page-parts';
import { ApexChart } from '@/components/dashboard/analytics-charts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useOrganization } from '@/components/providers/organization-provider';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { formatCurrency, formatNumber, formatPercent } from '@/lib/utils';

type DeviceRow = {
  device: string;
  spend: number;
  ctr: number;
  cpa: number;
  conversions: number;
  sessions: number;
  bounceRate: number;
};

type CountryRow = {
  countryCode: string;
  countryName: string;
  spend: number;
  ctr: number;
  clicks: number;
  conversions: number;
  sessions: number;
  revenue: number;
};

export default function CombinedDeviceAndCountryPage() {
  const { t } = useTranslation();
  const { organizationId } = useOrganization();
  const token = getAccessToken();
  const [filters, setFilters] = useState<Record<string, string>>({});

  const deviceQuery = useQuery({
    queryKey: ['analytics', 'device', organizationId, filters],
    queryFn: () =>
      api.analyticsQuery('device', organizationId, token!, {
        ...(filters.startDate && { startDate: filters.startDate }),
        ...(filters.endDate && { endDate: filters.endDate }),
        ...(filters.device && { device: filters.device }),
      }),
    enabled: Boolean(token && organizationId),
  });

  const countryQuery = useQuery({
    queryKey: ['analytics', 'country', organizationId, filters],
    queryFn: () =>
      api.analyticsQuery('country', organizationId, token!, {
        ...(filters.startDate && { startDate: filters.startDate }),
        ...(filters.endDate && { endDate: filters.endDate }),
        ...(filters.country && { country: filters.country }),
      }),
    enabled: Boolean(token && organizationId),
  });

  const deviceData = deviceQuery.data as {
    devices?: DeviceRow[];
    chart?: { categories: string[]; spend: number[]; conversions: number[] };
  } | undefined;

  const countryData = countryQuery.data as {
    countries?: CountryRow[];
    topCountries?: CountryRow[];
  } | undefined;

  const devices = deviceData?.devices || [];
  const countries = countryData?.countries || [];
  const topCountries = countryData?.topCountries || [];

  const loading = deviceQuery.isLoading || countryQuery.isLoading;

  const getDeviceIcon = (deviceStr: string) => {
    const lower = deviceStr.toLowerCase();
    if (lower.includes('mobile') || lower.includes('telefon') || lower.includes('mobil')) {
      return <Smartphone className="h-4 w-4 text-sky-500" />;
    }
    if (lower.includes('tablet')) {
      return <Tablet className="h-4 w-4 text-blue-500" />;
    }
    return <Monitor className="h-4 w-4 text-emerald-500" />;
  };

  return (
    <DashboardShell>
      <div className="space-y-8">
        <PageHeader
          title="Cihaz & Ülke Analizi"
          subtitle="Mobil, masaüstü, tablet ve coğrafi ülke performansının tek ekranda birleşik analizi"
        />

        <AnalyticsFiltersBar
          filters={filters}
          onChange={(k, v) => setFilters((p) => ({ ...p, [k]: v }))}
          options={{ devices: devices.map((d) => d.device) }}
        />

        {loading ? (
          <LoadingCard />
        ) : devices.length === 0 && countries.length === 0 ? (
          <EmptyState message={t('noData')} />
        ) : (
          <div className="space-y-8">
            {/* SECTION 1: CİHAZ DAĞILIMI */}
            <section className="space-y-4">
              <div className="flex items-center gap-2 border-l-2 border-primary pl-3">
                <Monitor className="h-5 w-5 text-primary" />
                <h2 className="text-base font-bold text-foreground uppercase tracking-wider">Cihaz Kırılımı (Mobil, Masaüstü, Tablet)</h2>
              </div>

              <div className="grid gap-4 xl:grid-cols-3">
                {deviceData?.chart && (
                  <Card className="border border-border/80 bg-card shadow-card xl:col-span-1">
                    <CardHeader>
                      <CardTitle className="text-sm font-bold text-card-foreground">Cihaz Bazlı Harcama Oranı</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ApexChart
                        type="donut"
                        height={280}
                        series={deviceData.chart.spend}
                        options={{
                          labels: deviceData.chart.categories,
                          chart: { toolbar: { show: false } },
                          legend: { position: 'bottom' },
                        }}
                      />
                    </CardContent>
                  </Card>
                )}

                <Card className="border border-border/80 bg-card shadow-card xl:col-span-2">
                  <CardContent className="p-0 overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-muted/50 text-muted-foreground font-bold uppercase tracking-wider border-b border-border/80">
                        <tr>
                          <th className="p-3.5">Cihaz Türü</th>
                          <th className="p-3.5 text-right">Harcama</th>
                          <th className="p-3.5 text-right">CTR</th>
                          <th className="p-3.5 text-right">CPA</th>
                          <th className="p-3.5 text-right">Dönüşüm</th>
                          <th className="p-3.5 text-right">Oturum</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60 text-foreground">
                        {devices.map((row) => (
                          <tr key={row.device} className="hover:bg-muted/40 transition-colors">
                            <td className="p-3.5 font-semibold flex items-center gap-2">
                              {getDeviceIcon(row.device)}
                              <span>{row.device}</span>
                            </td>
                            <td className="p-3.5 text-right font-medium">{formatCurrency(row.spend)}</td>
                            <td className="p-3.5 text-right font-medium">{formatPercent(row.ctr)}</td>
                            <td className="p-3.5 text-right font-medium">{formatCurrency(row.cpa)}</td>
                            <td className="p-3.5 text-right font-semibold text-emerald-600 dark:text-emerald-400">{formatNumber(row.conversions)}</td>
                            <td className="p-3.5 text-right font-medium">{formatNumber(row.sessions)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              </div>
            </section>

            {/* SECTION 2: ÜLKE & COĞRAFİ DAĞILIM */}
            <section className="space-y-4 pt-4">
              <div className="flex items-center gap-2 border-l-2 border-emerald-500 pl-3">
                <Globe className="h-5 w-5 text-emerald-500" />
                <h2 className="text-base font-bold text-foreground uppercase tracking-wider">Ülke & Coğrafi Performans Dağılımı</h2>
              </div>

              <div className="grid gap-4 xl:grid-cols-3">
                {topCountries.length > 0 && (
                  <Card className="border border-border/80 bg-card shadow-card xl:col-span-1">
                    <CardHeader>
                      <CardTitle className="text-sm font-bold text-card-foreground">En Çok Harcama Yapılan Ülkeler</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ApexChart
                        type="bar"
                        height={280}
                        series={[
                          {
                            name: t('spend'),
                            data: topCountries.map((c) => c.spend),
                          },
                        ]}
                        options={{
                          chart: { toolbar: { show: false } },
                          plotOptions: { bar: { horizontal: true, borderRadius: 4 } },
                          xaxis: {
                            categories: topCountries.map((c) => c.countryName || c.countryCode),
                          },
                          dataLabels: { enabled: false },
                        }}
                      />
                    </CardContent>
                  </Card>
                )}

                <Card className="border border-border/80 bg-card shadow-card xl:col-span-2">
                  <CardContent className="p-0 overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-muted/50 text-muted-foreground font-bold uppercase tracking-wider border-b border-border/80">
                        <tr>
                          <th className="p-3.5">Ülke</th>
                          <th className="p-3.5 text-right">Harcama</th>
                          <th className="p-3.5 text-right">Tıklama</th>
                          <th className="p-3.5 text-right">CTR</th>
                          <th className="p-3.5 text-right">Dönüşüm</th>
                          <th className="p-3.5 text-right">Ciro</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60 text-foreground">
                        {countries.map((row) => (
                          <tr key={row.countryCode} className="hover:bg-muted/40 transition-colors">
                            <td className="p-3.5 font-semibold text-foreground">
                              {row.countryName || row.countryCode}
                            </td>
                            <td className="p-3.5 text-right font-medium">{formatCurrency(row.spend)}</td>
                            <td className="p-3.5 text-right font-medium">{formatNumber(row.clicks)}</td>
                            <td className="p-3.5 text-right font-medium">{formatPercent(row.ctr)}</td>
                            <td className="p-3.5 text-right font-semibold text-emerald-600 dark:text-emerald-400">{formatNumber(row.conversions)}</td>
                            <td className="p-3.5 text-right font-bold text-sky-600 dark:text-sky-400">{formatCurrency(row.revenue)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              </div>
            </section>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
