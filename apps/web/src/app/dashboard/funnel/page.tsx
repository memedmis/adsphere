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
import { FunnelChart } from '@/components/dashboard/analytics-charts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useOrganization } from '@/components/providers/organization-provider';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';

type FunnelStage = {
  name: string;
  value: number;
  percentOfTop: number;
  dropOffRate: number;
};

export default function FunnelPage() {
  const { t } = useTranslation();
  const { organizationId } = useOrganization();
  const token = getAccessToken();
  const [filters, setFilters] = useState<Record<string, string>>({});

  const query = useQuery({
    queryKey: ['analytics', 'funnel', organizationId, filters],
    queryFn: () =>
      api.analyticsQuery('funnel', organizationId, token!, {
        ...(filters.startDate && { startDate: filters.startDate }),
        ...(filters.endDate && { endDate: filters.endDate }),
      }),
    enabled: Boolean(token && organizationId),
  });

  const funnel = (query.data as { funnel?: FunnelStage[] } | undefined)?.funnel || [];

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader title={t('funnelTitle')} subtitle={t('funnelSubtitle')} />
        <AnalyticsFiltersBar filters={filters} onChange={(k, v) => setFilters((p) => ({ ...p, [k]: v }))} />

        {query.isLoading ? (
          <LoadingCard />
        ) : funnel.length === 0 || funnel.every((s) => s.value === 0) ? (
          <EmptyState message={t('noData')} />
        ) : (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
            <Card>
              <CardHeader>
                <CardTitle>{t('funnelTitle')}</CardTitle>
              </CardHeader>
              <CardContent>
                <FunnelChart stages={funnel} />
              </CardContent>
            </Card>
          </motion.div>
        )}
      </div>
    </DashboardShell>
  );
}
