'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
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

type HourlyRow = {
  hour: number;
  spend: number;
  clicks: number;
  ctr: number;
  conversions: number;
};

type HeatmapCell = {
  date: string;
  hour: number;
  value: number;
};

export default function HourlyPage() {
  const { t } = useTranslation();
  const { organizationId } = useOrganization();
  const token = getAccessToken();
  const [filters, setFilters] = useState<Record<string, string>>({});

  const query = useQuery({
    queryKey: ['analytics', 'hourly', organizationId, filters],
    queryFn: () =>
      api.analyticsQuery('hourly', organizationId, token!, {
        ...(filters.startDate && { startDate: filters.startDate }),
        ...(filters.endDate && { endDate: filters.endDate }),
      }),
    enabled: Boolean(token && organizationId),
  });

  const data = query.data as { hourly?: HourlyRow[]; heatmap?: HeatmapCell[] } | undefined;
  const hourly = data?.hourly || [];
  const heatmap = data?.heatmap || [];

  const hasData = hourly.some((h) => h.spend > 0 || h.clicks > 0);

  const heatmapSeries = useMemo(() => {
    const dates = [...new Set(heatmap.map((h) => h.date))];
    return dates.map((date) => ({
      name: date,
      data: Array.from({ length: 24 }, (_, hour) => {
        const cell = heatmap.find((h) => h.date === date && h.hour === hour);
        return { x: `${hour}:00`, y: cell?.value || 0 };
      }),
    }));
  }, [heatmap]);

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader title={t('hourlyTitle')} subtitle={t('hourlySubtitle')} />
        <AnalyticsFiltersBar filters={filters} onChange={(k, v) => setFilters((p) => ({ ...p, [k]: v }))} />

        {query.isLoading ? (
          <LoadingCard />
        ) : !hasData ? (
          <EmptyState message={t('noData')} />
        ) : (
          <div className="grid gap-6 lg:grid-cols-1">
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <Card>
                <CardHeader>
                  <CardTitle>{t('hourlySpendTrend')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <ApexChart
                    type="line"
                    height={320}
                    series={[
                      { name: t('spend'), data: hourly.map((h) => h.spend) },
                      { name: t('clicks'), data: hourly.map((h) => h.clicks) },
                    ]}
                    options={{
                      chart: { toolbar: { show: false } },
                      xaxis: { categories: hourly.map((h) => `${h.hour}:00`) },
                      stroke: { curve: 'smooth', width: 2 },
                      dataLabels: { enabled: false },
                    }}
                  />
                </CardContent>
              </Card>
            </motion.div>

            {heatmapSeries.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
              >
                <Card>
                  <CardHeader>
                    <CardTitle>{t('hourlyHeatmap')}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ApexChart
                      type="heatmap"
                      height={Math.max(280, heatmapSeries.length * 40)}
                      series={heatmapSeries}
                      options={{
                        chart: { toolbar: { show: false } },
                        dataLabels: { enabled: false },
                        plotOptions: {
                          heatmap: {
                            shadeIntensity: 0.5,
                            colorScale: {
                              ranges: [
                                { from: 0, to: 0, color: '#f4f4f5', name: 'none' },
                                { from: 0.01, to: 50, color: '#93c5fd', name: 'low' },
                                { from: 50.01, to: 200, color: '#3b82f6', name: 'medium' },
                                { from: 200.01, to: 10000, color: '#1d4ed8', name: 'high' },
                              ],
                            },
                          },
                        },
                      }}
                    />
                  </CardContent>
                </Card>
              </motion.div>
            )}

            <Card>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40">
                      <th className="px-4 py-3 text-left font-medium">{t('hour')}</th>
                      <th className="px-4 py-3 text-right font-medium">{t('spend')}</th>
                      <th className="px-4 py-3 text-right font-medium">{t('clicks')}</th>
                      <th className="px-4 py-3 text-right font-medium">{t('ctr')}</th>
                      <th className="px-4 py-3 text-right font-medium">{t('conversions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hourly.map((row) => (
                      <tr key={row.hour} className="border-b">
                        <td className="px-4 py-3 font-medium">{row.hour}:00</td>
                        <td className="px-4 py-3 text-right">{formatCurrency(row.spend)}</td>
                        <td className="px-4 py-3 text-right">{formatNumber(row.clicks)}</td>
                        <td className="px-4 py-3 text-right">{formatPercent(row.ctr)}</td>
                        <td className="px-4 py-3 text-right">{formatNumber(row.conversions)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
