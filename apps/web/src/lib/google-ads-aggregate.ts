import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { listGoogleAdsAccounts } from '@/lib/demo-accounts';

export type DashboardMetrics = Record<string, number>;

export type AdsAccountRef = {
  id: string;
  provider: string;
  accountName?: string | null;
  externalAccountId?: string;
  metadata?: { type?: string } | null;
};

export function aggregateDashboardMetrics(items: DashboardMetrics[]): DashboardMetrics {
  if (!items.length) return {};
  if (items.length === 1) return items[0];

  const totalSpend = items.reduce((sum, m) => sum + (m.totalSpend || 0), 0);
  const totalClicks = items.reduce((sum, m) => sum + (m.totalClicks || 0), 0);
  const totalImpressions = items.reduce((sum, m) => sum + (m.totalImpressions || 0), 0);
  const conversions = items.reduce((sum, m) => sum + (m.conversions || 0), 0);
  const conversionValue = items.reduce((sum, m) => sum + (m.revenue || 0), 0);
  const activeCampaigns = items.reduce((sum, m) => sum + (m.activeCampaigns || 0), 0);
  const pausedCampaigns = items.reduce((sum, m) => sum + (m.pausedCampaigns || 0), 0);

  const result: DashboardMetrics = {
    totalSpend,
    totalClicks,
    totalImpressions,
    ctr: totalImpressions > 0 ? (totalClicks / totalImpressions) * 100 : 0,
    cpc: totalClicks > 0 ? totalSpend / totalClicks : 0,
    cpm: totalImpressions > 0 ? (totalSpend / totalImpressions) * 1000 : 0,
    conversions,
    costPerConversion: conversions > 0 ? totalSpend / conversions : 0,
    activeCampaigns,
    pausedCampaigns,
    rejectedAds: 0,
  };

  if (conversionValue > 0) {
    result.revenue = conversionValue;
  }
  if (totalSpend > 0 && conversionValue > 0) {
    result.roas = conversionValue / totalSpend;
  }

  return result;
}

export function useGoogleAdsDashboard(
  accounts: AdsAccountRef[] | undefined,
  token: string | null,
  queryKeyPrefix = 'dashboard',
  options?: { refetchInterval?: number },
) {
  const adsAccounts = listGoogleAdsAccounts(accounts);

  const queries = useQueries({
    queries: adsAccounts.map((account) => ({
      queryKey: [queryKeyPrefix, account.id],
      queryFn: () => api.getDashboard(account.id, token!),
      enabled: Boolean(token && account.id),
      refetchInterval: options?.refetchInterval,
    })),
  });

  const metrics = useMemo(() => {
    const items = queries
      .map((query) => query.data)
      .filter((data): data is DashboardMetrics => Boolean(data));
    return items.length ? aggregateDashboardMetrics(items) : undefined;
  }, [queries]);

  const isLoading = queries.some((query) => query.isLoading);
  const isFetching = queries.some((query) => query.isFetching);

  const refetch = () => {
    queries.forEach((query) => {
      void query.refetch();
    });
  };

  return {
    adsAccounts,
    metrics,
    isLoading,
    isFetching,
    refetch,
    hasAccounts: adsAccounts.length > 0,
  };
}

export type CampaignRow = {
  name: string;
  status: string;
  costMicros: number | bigint;
  clicks: number | bigint;
  impressions: number | bigint;
  ctr: number;
  conversions: number;
};

export type MergedCampaignRow = CampaignRow & {
  accountLabel: string;
  rowKey: string;
};

export function useGoogleAdsCampaigns(
  accounts: AdsAccountRef[] | undefined,
  token: string | null,
  filters: { status?: string; search?: string },
) {
  const adsAccounts = listGoogleAdsAccounts(accounts);

  const queries = useQueries({
    queries: adsAccounts.map((account) => ({
      queryKey: ['campaigns', account.id, filters.status, filters.search],
      queryFn: () =>
        api.getCampaigns(account.id, token!, 1, {
          status: filters.status || undefined,
          search: filters.search || undefined,
        }),
      enabled: Boolean(token && account.id),
    })),
  });

  const rows = useMemo(() => {
    const merged: MergedCampaignRow[] = [];
    queries.forEach((query, index) => {
      const account = adsAccounts[index];
      const label = account.accountName || account.externalAccountId || account.id;
      (query.data?.items || []).forEach((item, itemIndex) => {
        const row = item as CampaignRow;
        merged.push({
          ...row,
          accountLabel: label,
          rowKey: `${account.id}-${itemIndex}-${row.name}`,
        });
      });
    });
    return merged;
  }, [queries, adsAccounts]);

  const isLoading = queries.some((query) => query.isLoading);

  return {
    adsAccounts,
    rows,
    isLoading,
    hasAccounts: adsAccounts.length > 0,
  };
}
