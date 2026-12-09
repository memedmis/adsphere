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
import { formatNumber, formatPercent } from '@/lib/utils';

type LandingPageRow = {
  pagePath: string;
  sessions: number;
  users: number;
  bounceRate: number;
  conversions: number;
  conversionRate: number;
};

export default function LandingPagesPage() {
  const { t } = useTranslation();
  const { organizationId } = useOrganization();
  const token = getAccessToken();
  const [filters, setFilters] = useState<Record<string, string>>({});

  const query = useQuery({
    queryKey: ['analytics', 'landing-pages', organizationId, filters],
    queryFn: () =>
      api.analyticsQuery('landing-pages', organizationId, token!, {
        ...(filters.startDate && { startDate: filters.startDate }),
        ...(filters.endDate && { endDate: filters.endDate }),
        ...(filters.country && { country: filters.country }),
        ...(filters.campaign && { campaign: filters.campaign }),
        ...(filters.device && { device: filters.device }),
      }),
    enabled: Boolean(token && organizationId),
  });

  const data = query.data as {
    pages?: LandingPageRow[];
    chart?: { categories: string[]; sessions: number[]; conversions: number[] };
    filters?: { countries?: string[]; campaigns?: string[]; devices?: string[] };
  } | undefined;

  const pages = data?.pages || [];

  function onFilterChange(key: string, value: string) {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader title={t('landingPagesTitle')} subtitle={t('landingPagesSubtitle')} />
        <AnalyticsFiltersBar
          filters={filters}
          onChange={onFilterChange}
          options={{
            countries: data?.filters?.countries,
            campaigns: data?.filters?.campaigns,
            devices: data?.filters?.devices,
          }}
        />

        {query.isLoading ? (
          <LoadingCard />
        ) : pages.length === 0 ? (
          <EmptyState message={t('noData')} />
        ) : (
          <>
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <Card>
                <CardHeader>
                  <CardTitle>{t('sessions')}</CardTitle>
                </CardHeader>
                <CardContent>
                  {data?.chart && (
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
                  )}
                </CardContent>
              </Card>
            </motion.div>

            <Card>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40">
                      <th className="px-4 py-3 text-left font-medium">{t('pagePath')}</th>
                      <th className="px-4 py-3 text-right font-medium">{t('sessions')}</th>
                      <th className="px-4 py-3 text-right font-medium">{t('users')}</th>
                      <th className="px-4 py-3 text-right font-medium">{t('bounceRate')}</th>
                      <th className="px-4 py-3 text-right font-medium">{t('conversions')}</th>
                      <th className="px-4 py-3 text-right font-medium">{t('conversionRate')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pages.map((page) => (
                      <tr key={page.pagePath} className="border-b">
                        <td className="px-4 py-3 font-medium">{page.pagePath}</td>
                        <td className="px-4 py-3 text-right">{formatNumber(page.sessions)}</td>
                        <td className="px-4 py-3 text-right">{formatNumber(page.users)}</td>
                        <td className="px-4 py-3 text-right">{formatPercent(page.bounceRate)}</td>
                        <td className="px-4 py-3 text-right">{formatNumber(page.conversions)}</td>
                        <td className="px-4 py-3 text-right">{formatPercent(page.conversionRate)}</td>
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
