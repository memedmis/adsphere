'use client';

import { useState } from 'react';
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

type UtmRow = {
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  sessions: number;
  users: number;
  conversions: number;
  cost: number;
  clicks: number;
  ctr: number;
  cpc: number;
};

export default function UtmPage() {
  const { t } = useTranslation();
  const { organizationId } = useOrganization();
  const token = getAccessToken();
  const [filters, setFilters] = useState<Record<string, string>>({});

  const query = useQuery({
    queryKey: ['analytics', 'utm', organizationId, filters],
    queryFn: () =>
      api.analyticsQuery('utm', organizationId, token!, {
        ...(filters.startDate && { startDate: filters.startDate }),
        ...(filters.endDate && { endDate: filters.endDate }),
      }),
    enabled: Boolean(token && organizationId),
  });

  const data = query.data as {
    rows?: UtmRow[];
    chart?: { categories: string[]; sessions: number[]; conversions: number[] };
  } | undefined;

  const rows = data?.rows || [];

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader title={t('utmTitle')} subtitle={t('utmSubtitle')} />
        <AnalyticsFiltersBar filters={filters} onChange={(k, v) => setFilters((p) => ({ ...p, [k]: v }))} />

        {query.isLoading ? (
          <LoadingCard />
        ) : rows.length === 0 ? (
          <EmptyState message={t('noData')} />
        ) : (
          <>
            {data?.chart && (
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                <Card>
                  <CardHeader>
                    <CardTitle>{t('utmCampaign')}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ApexChart
                      type="bar"
                      height={320}
                      series={[
                        { name: t('sessions'), data: data.chart.sessions },
                        { name: t('conversions'), data: data.chart.conversions },
                      ]}
                      options={{
                        chart: { toolbar: { show: false } },
                        xaxis: { categories: data.chart.categories },
                        dataLabels: { enabled: false },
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
                      <th className="px-4 py-3 text-left font-medium">{t('utmSource')}</th>
                      <th className="px-4 py-3 text-left font-medium">{t('utmMedium')}</th>
                      <th className="px-4 py-3 text-left font-medium">{t('utmCampaign')}</th>
                      <th className="px-4 py-3 text-right font-medium">{t('sessions')}</th>
                      <th className="px-4 py-3 text-right font-medium">{t('clicks')}</th>
                      <th className="px-4 py-3 text-right font-medium">{t('ctr')}</th>
                      <th className="px-4 py-3 text-right font-medium">{t('cpc')}</th>
                      <th className="px-4 py-3 text-right font-medium">{t('spend')}</th>
                      <th className="px-4 py-3 text-right font-medium">{t('conversions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, i) => (
                      <tr key={`${row.utmSource}-${row.utmCampaign}-${i}`} className="border-b">
                        <td className="px-4 py-3">{row.utmSource || '—'}</td>
                        <td className="px-4 py-3">{row.utmMedium || '—'}</td>
                        <td className="px-4 py-3 font-medium">{row.utmCampaign || '—'}</td>
                        <td className="px-4 py-3 text-right">{formatNumber(row.sessions)}</td>
                        <td className="px-4 py-3 text-right">{formatNumber(row.clicks)}</td>
                        <td className="px-4 py-3 text-right">{formatPercent(row.ctr)}</td>
                        <td className="px-4 py-3 text-right">{formatCurrency(row.cpc)}</td>
                        <td className="px-4 py-3 text-right">{formatCurrency(row.cost)}</td>
                        <td className="px-4 py-3 text-right">{formatNumber(row.conversions)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </DashboardShell>
  );
}
