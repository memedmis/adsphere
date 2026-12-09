'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table';
import {
  CircleDollarSign,
  MousePointerClick,
  Share2,
  Target,
  TrendingUp,
} from 'lucide-react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { MetricCard } from '@/components/dashboard/metric-card';
import { DashboardHero, PageShell, SectionHeader } from '@/components/dashboard/page-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useOrganization } from '@/components/providers/organization-provider';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { useTranslation } from '@/hooks/use-translation';
import { formatCurrency, formatNumber, formatPercent } from '@/lib/utils';

type MetaCampaignRow = {
  id: string;
  name: string;
  objective: string;
  status: string;
  spend: number;
  clicks: number;
  impressions: number;
  ctr: number;
  conversions: number;
  roas: number;
};

const columnHelper = createColumnHelper<MetaCampaignRow>();

export default function MetaAdsPage() {
  const { t } = useTranslation();
  const { organizationId } = useOrganization();
  const token = getAccessToken();
  const [search, setSearch] = useState('');

  const metaDataQuery = useQuery({
    queryKey: ['analytics', 'meta-ads', organizationId],
    queryFn: () => api.analyticsQuery('meta-ads', organizationId, token!),
    enabled: Boolean(token && organizationId),
  });

  const demoData = useMemo<MetaCampaignRow[]>(() => [
    {
      id: 'mc-1',
      name: 'Meta Lead Gen — Hizmet Kampanyası',
      objective: 'LEAD_GENERATION',
      status: 'ACTIVE',
      spend: 14250,
      clicks: 3420,
      impressions: 128400,
      ctr: 0.0266,
      conversions: 248,
      roas: 4.85,
    },
    {
      id: 'mc-2',
      name: 'Instagram Reels — Premium Paket Retargeting',
      objective: 'CONVERSIONS',
      status: 'ACTIVE',
      spend: 8900,
      clicks: 2150,
      impressions: 94500,
      ctr: 0.0227,
      conversions: 162,
      roas: 5.42,
    },
    {
      id: 'mc-3',
      name: 'Facebook Feed — Yurt Dışı Müşteri Kazanımı',
      objective: 'OUTCOME_SALES',
      status: 'PAUSED',
      spend: 6400,
      clicks: 1280,
      impressions: 51200,
      ctr: 0.025,
      conversions: 84,
      roas: 3.90,
    },
  ], []);

  const filteredData = useMemo(() => {
    if (!search.trim()) return demoData;
    return demoData.filter((row) =>
      row.name.toLowerCase().includes(search.toLowerCase()) ||
      row.objective.toLowerCase().includes(search.toLowerCase()),
    );
  }, [demoData, search]);

  const columns = useMemo(
    () => [
      columnHelper.accessor('name', {
        header: 'Kampanya Adı',
        cell: (info) => (
          <div className="flex items-center gap-2">
            <Share2 className="h-4 w-4 text-sky-500 shrink-0" />
            <span className="font-semibold text-foreground">{info.getValue()}</span>
          </div>
        ),
      }),
      columnHelper.accessor('objective', {
        header: 'Hedef',
        cell: (info) => (
          <span className="inline-flex items-center rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold text-primary">
            {info.getValue()}
          </span>
        ),
      }),
      columnHelper.accessor('status', {
        header: 'Durum',
        cell: (info) => (
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
              info.getValue() === 'ACTIVE'
                ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                : 'bg-muted border border-border text-muted-foreground'
            }`}
          >
            {info.getValue()}
          </span>
        ),
      }),
      columnHelper.accessor('spend', {
        header: 'Harcama',
        cell: (info) => formatCurrency(info.getValue()),
      }),
      columnHelper.accessor('clicks', {
        header: 'Tıklama',
        cell: (info) => formatNumber(info.getValue()),
      }),
      columnHelper.accessor('impressions', {
        header: 'Gösterim',
        cell: (info) => formatNumber(info.getValue()),
      }),
      columnHelper.accessor('ctr', {
        header: 'CTR',
        cell: (info) => formatPercent(info.getValue()),
      }),
      columnHelper.accessor('conversions', {
        header: 'Dönüşüm',
        cell: (info) => formatNumber(info.getValue()),
      }),
      columnHelper.accessor('roas', {
        header: 'ROAS',
        cell: (info) => `${info.getValue().toFixed(2)}x`,
      }),
    ],
    [],
  );

  const table = useReactTable({
    data: filteredData,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const loading = metaDataQuery.isLoading;

  return (
    <DashboardShell>
      <PageShell fullWidth>
        <DashboardHero
          title="Meta Ads (Facebook & Instagram)"
          subtitle="Facebook Feed, Instagram Reels, Stories ve Meta Conversions API (CAPI) performans takibi"
          badge="Meta Marketing API v19.0"
        />

        <section className="space-y-4">
          <SectionHeader title="Meta Reklam Metrikleri" />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              title="Meta Toplam Harcama"
              value={formatCurrency(29550)}
              icon={CircleDollarSign}
              accent="primary"
              loading={loading}
            />
            <MetricCard
              title="Instagram & FB Tıklamaları"
              value={formatNumber(6850)}
              icon={MousePointerClick}
              accent="chart-2"
              loading={loading}
            />
            <MetricCard
              title="Meta Lead / Dönüşüm"
              value={formatNumber(494)}
              icon={Target}
              accent="chart-3"
              loading={loading}
            />
            <MetricCard
              title="Meta Ortalama ROAS"
              value="4.72x"
              icon={TrendingUp}
              accent="chart-4"
              loading={loading}
            />
          </div>
        </section>

        {/* Campaign Breakdown Table */}
        <Card className="border border-border/80 bg-card shadow-card">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/60 pb-4">
            <div>
              <CardTitle className="text-base font-bold text-foreground">Meta Kampanya Performansı</CardTitle>
              <p className="text-xs text-muted-foreground">Facebook ve Instagram aktif reklam kampanyalarınız</p>
            </div>
            <div className="w-full sm:w-64">
              <Input
                placeholder="Kampanya ara..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-9 bg-background border-input text-xs text-foreground placeholder:text-muted-foreground"
              />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/50 text-muted-foreground font-bold uppercase tracking-wider border-b border-border/80">
                  {table.getHeaderGroups().map((headerGroup) => (
                    <tr key={headerGroup.id}>
                      {headerGroup.headers.map((header) => (
                        <th key={header.id} className="p-3.5">
                          {flexRender(header.column.columnDef.header, header.getContext())}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody className="divide-y divide-border/60 text-foreground">
                  {table.getRowModel().rows.map((row) => (
                    <tr key={row.id} className="hover:bg-muted/40 transition-colors">
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id} className="p-3.5 font-medium">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </PageShell>
    </DashboardShell>
  );
}
