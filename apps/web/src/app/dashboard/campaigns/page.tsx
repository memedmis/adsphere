'use client';



import { useMemo, useState } from 'react';

import { useQuery } from '@tanstack/react-query';

import { DashboardShell } from '@/components/dashboard/dashboard-shell';

import { DataAvailabilityBanner } from '@/components/dashboard/data-availability-banner';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import { Input } from '@/components/ui/input';

import { Skeleton } from '@/components/ui/skeleton';

import { getAccessToken } from '@/lib/auth-storage';

import { api } from '@/lib/api';

import { useTranslation } from '@/hooks/use-translation';

import { formatCurrency, formatNumber, formatPercent } from '@/lib/utils';

import { useGoogleAdsCampaigns, type MergedCampaignRow } from '@/lib/google-ads-aggregate';

import { getGoogleAdsAvailability, shouldShowNoDataYet } from '@/lib/connection-status';

import { useOrganization } from '@/components/providers/organization-provider';

import {

  useReactTable,

  getCoreRowModel,

  flexRender,

  createColumnHelper,

} from '@tanstack/react-table';



const columnHelper = createColumnHelper<MergedCampaignRow>();



export default function CampaignsPage() {

  const { t } = useTranslation();

  const token = getAccessToken();

  const { organization } = useOrganization();

  const [statusFilter, setStatusFilter] = useState('');

  const [search, setSearch] = useState('');



  const columns = useMemo(

    () => [

      columnHelper.accessor('accountLabel', { header: t('adsAccountColumn') }),

      columnHelper.accessor('name', { header: t('campaign') }),

      columnHelper.accessor('status', { header: t('status') }),

      columnHelper.accessor('costMicros', {

        header: t('spend'),

        cell: (info) => formatCurrency(Number(info.getValue()) / 1_000_000),

      }),

      columnHelper.accessor('clicks', {

        header: t('clicks'),

        cell: (info) => formatNumber(Number(info.getValue())),

      }),

      columnHelper.accessor('impressions', {

        header: t('impressions'),

        cell: (info) => formatNumber(Number(info.getValue())),

      }),

      columnHelper.accessor('ctr', {

        header: t('ctr'),

        cell: (info) => formatPercent(info.getValue()),

      }),

      columnHelper.accessor('conversions', {

        header: t('conversions'),

        cell: (info) => formatNumber(info.getValue()),

      }),

    ],

    [t],

  );



  const orgsQuery = useQuery({

    queryKey: ['organizations'],

    queryFn: () => api.getOrganizations(token!),

    enabled: Boolean(token),

  });



  const accounts = organization?.connectedAccounts ?? orgsQuery.data?.[0]?.connectedAccounts ?? [];

  const adsAvailability = useMemo(() => getGoogleAdsAvailability(accounts), [accounts]);



  const { rows, isLoading } = useGoogleAdsCampaigns(accounts, token, {

    status: statusFilter || undefined,

    search: search || undefined,

  });



  const noDataYet = shouldShowNoDataYet(adsAvailability, rows.length > 0, isLoading);

  const table = useReactTable({

    data: rows,

    columns,

    getCoreRowModel: getCoreRowModel(),

    getRowId: (row) => row.rowKey,

  });



  return (

    <DashboardShell>

      <div className="space-y-6">

        <div>

          <h1 className="text-3xl font-semibold tracking-tight">{t('campaignsTitle')}</h1>

          <p className="text-muted-foreground mt-1">{t('campaignsSubtitle')}</p>

        </div>



        <div className="flex flex-wrap gap-3">

          <select

            value={statusFilter}

            onChange={(e) => setStatusFilter(e.target.value)}

            className="h-10 rounded-md border bg-background px-3 text-sm"

          >

            <option value="">{t('filterAll')}</option>

            <option value="ENABLED">{t('filterEnabled')}</option>

            <option value="PAUSED">{t('filterPaused')}</option>

          </select>

          <Input

            value={search}

            onChange={(e) => setSearch(e.target.value)}

            placeholder={t('searchPlaceholder')}

            className="max-w-sm"

          />

        </div>



        {adsAvailability.reason && (

          <DataAvailabilityBanner

            reason={adsAvailability.reason}

            syncError={adsAvailability.syncError}

          />

        )}



        {!adsAvailability.reason && noDataYet && (

          <DataAvailabilityBanner reason="no_data_yet" />

        )}



        <Card>

          <CardHeader>

            <CardTitle>{t('allCampaigns')}</CardTitle>

          </CardHeader>

          <CardContent className="overflow-x-auto">

            {isLoading ? (

              <Skeleton className="h-64 w-full" />

            ) : (

              <table className="w-full text-sm">

                <thead>

                  {table.getHeaderGroups().map((headerGroup) => (

                    <tr key={headerGroup.id} className="border-b text-left text-muted-foreground">

                      {headerGroup.headers.map((header) => (

                        <th key={header.id} className="py-3 pr-4 font-medium">

                          {flexRender(header.column.columnDef.header, header.getContext())}

                        </th>

                      ))}

                    </tr>

                  ))}

                </thead>

                <tbody>

                  {table.getRowModel().rows.map((row) => (

                    <tr key={row.id} className="border-b border-border/50">

                      {row.getVisibleCells().map((cell) => (

                        <td key={cell.id} className="py-3 pr-4">

                          {flexRender(cell.column.columnDef.cell, cell.getContext())}

                        </td>

                      ))}

                    </tr>

                  ))}

                </tbody>

              </table>

            )}

          </CardContent>

        </Card>

      </div>

    </DashboardShell>

  );

}

