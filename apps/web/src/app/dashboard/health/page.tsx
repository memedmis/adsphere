'use client';

import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { EmptyState, LoadingCard, PageHeader } from '@/components/dashboard/analytics-page-parts';
import { HealthBadge } from '@/components/dashboard/analytics-charts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useOrganization } from '@/components/providers/organization-provider';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';

type HealthCheck = {
  status: 'green' | 'yellow' | 'red';
  message: string;
  lastSyncAt?: string;
};

const CHECK_LABELS: Record<string, string> = {
  googleAds: 'healthCheckGoogleAds',
  meta: 'healthCheckMeta',
  ga4: 'healthCheckGa4',
  searchConsole: 'healthCheckSearchConsole',
  clarity: 'healthCheckClarity',
  token: 'healthCheckToken',
  cron: 'healthCheckCron',
  queue: 'healthCheckQueue',
  api: 'healthCheckApi',
};

export default function HealthPage() {
  const { t } = useTranslation();
  const { organizationId } = useOrganization();
  const token = getAccessToken();

  const query = useQuery({
    queryKey: ['health-score', organizationId],
    queryFn: () => api.getHealthScore(organizationId, token!),
    enabled: Boolean(token && organizationId),
  });

  const data = query.data as { score?: number; checks?: Record<string, HealthCheck> } | undefined;
  const checks = data?.checks || {};
  const checkEntries = Object.entries(checks);

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader title={t('healthTitle')} subtitle={t('healthSubtitle')} />

        {query.isLoading ? (
          <LoadingCard />
        ) : checkEntries.length === 0 ? (
          <EmptyState message={t('noData')} />
        ) : (
          <>
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <Card>
                <CardHeader>
                  <CardTitle>{t('healthScore')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-5xl font-semibold">{data?.score ?? 0}%</p>
                </CardContent>
              </Card>
            </motion.div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {checkEntries.map(([key, check], index) => (
                <motion.div
                  key={key}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <Card>
                    <CardContent className="flex items-start gap-3 py-4">
                      <HealthBadge status={check.status} />
                      <div className="min-w-0">
                        <p className="font-medium">
                          {t((CHECK_LABELS[key] || key) as Parameters<typeof t>[0])}
                        </p>
                        <p className="text-sm text-muted-foreground">{check.message}</p>
                        {check.lastSyncAt && (
                          <p className="text-xs text-muted-foreground mt-1">
                            {new Date(check.lastSyncAt).toLocaleString()}
                          </p>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          </>
        )}
      </div>
    </DashboardShell>
  );
}
