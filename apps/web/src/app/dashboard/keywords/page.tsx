'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { EmptyState, LoadingCard, PageHeader } from '@/components/dashboard/analytics-page-parts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { useOrganization } from '@/components/providers/organization-provider';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { formatCurrency, formatNumber, formatPercent } from '@/lib/utils';

type KeywordRow = {
  id: string;
  keyword: string;
  matchType: string;
  clicks: number;
  ctr: number;
  cpc: number;
  spend: number;
  conversions: number;
  cpa: number;
  qualityScore: number | null;
};

const SORT_FIELDS = ['clicks', 'spend', 'ctr', 'cpc', 'conversions', 'cpa', 'qualityScore'] as const;

export default function KeywordsPage() {
  const { t } = useTranslation();
  const { organizationId } = useOrganization();
  const token = getAccessToken();
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<string>('clicks');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [exporting, setExporting] = useState<'csv' | 'excel' | null>(null);

  const query = useQuery({
    queryKey: ['analytics', 'keywords', organizationId, search, sortBy, sortDir],
    queryFn: () =>
      api.analyticsQuery('keywords', organizationId, token!, {
        ...(search && { search }),
        sortBy,
        sortDir,
      }),
    enabled: Boolean(token && organizationId),
  });

  const keywords = (query.data as { keywords?: KeywordRow[] } | undefined)?.keywords || [];

  async function handleExport(format: 'csv' | 'excel') {
    if (!token || !organizationId) return;
    setExporting(format);
    try {
      await api.exportKeywords(organizationId, token, format, {
        ...(search && { search }),
        sortBy,
        sortDir,
      });
    } finally {
      setExporting(null);
    }
  }

  function toggleSort(field: string) {
    if (sortBy === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('desc');
    }
  }

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader title={t('keywordsTitle')} subtitle={t('keywordsSubtitle')} />

        <div className="flex flex-wrap gap-3 items-center">
          <Input
            placeholder={t('searchKeywords')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="max-w-xs"
          />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="h-10 rounded-md border bg-background px-3 text-sm"
          >
            {SORT_FIELDS.map((field) => (
              <option key={field} value={field}>
                {t('sortBy')}: {field}
              </option>
            ))}
          </select>
          <Button variant="outline" size="sm" onClick={() => handleExport('csv')} disabled={!!exporting}>
            {exporting === 'csv' ? t('loading') : t('exportKeywordsCsv')}
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleExport('excel')} disabled={!!exporting}>
            {exporting === 'excel' ? t('loading') : t('exportKeywordsExcel')}
          </Button>
        </div>

        {query.isLoading ? (
          <LoadingCard />
        ) : keywords.length === 0 ? (
          <EmptyState message={t('noData')} />
        ) : (
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="px-4 py-3 text-left font-medium cursor-pointer" onClick={() => toggleSort('keyword')}>
                      {t('keyword')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium">{t('matchType')}</th>
                    <th className="px-4 py-3 text-right font-medium cursor-pointer" onClick={() => toggleSort('clicks')}>
                      {t('clicks')}
                    </th>
                    <th className="px-4 py-3 text-right font-medium cursor-pointer" onClick={() => toggleSort('ctr')}>
                      {t('ctr')}
                    </th>
                    <th className="px-4 py-3 text-right font-medium cursor-pointer" onClick={() => toggleSort('cpc')}>
                      {t('cpc')}
                    </th>
                    <th className="px-4 py-3 text-right font-medium cursor-pointer" onClick={() => toggleSort('spend')}>
                      {t('spend')}
                    </th>
                    <th className="px-4 py-3 text-right font-medium cursor-pointer" onClick={() => toggleSort('conversions')}>
                      {t('conversions')}
                    </th>
                    <th className="px-4 py-3 text-right font-medium cursor-pointer" onClick={() => toggleSort('cpa')}>
                      {t('cpa')}
                    </th>
                    <th className="px-4 py-3 text-right font-medium cursor-pointer" onClick={() => toggleSort('qualityScore')}>
                      {t('qualityScore')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {keywords.map((row) => (
                    <tr key={row.id} className="border-b">
                      <td className="px-4 py-3 font-medium">{row.keyword}</td>
                      <td className="px-4 py-3">{row.matchType}</td>
                      <td className="px-4 py-3 text-right">{formatNumber(row.clicks)}</td>
                      <td className="px-4 py-3 text-right">{formatPercent(row.ctr)}</td>
                      <td className="px-4 py-3 text-right">{formatCurrency(row.cpc)}</td>
                      <td className="px-4 py-3 text-right">{formatCurrency(row.spend)}</td>
                      <td className="px-4 py-3 text-right">{formatNumber(row.conversions)}</td>
                      <td className="px-4 py-3 text-right">{formatCurrency(row.cpa)}</td>
                      <td className="px-4 py-3 text-right">{row.qualityScore ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardShell>
  );
}
