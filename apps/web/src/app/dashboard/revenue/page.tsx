'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useOrganization } from '@/components/providers/organization-provider';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { useTranslation } from '@/hooks/use-translation';
import { formatCurrency } from '@/lib/utils';

function pct(value: number) {
  return `${(value * 100).toFixed(1)}%`;
}

export default function RevenuePage() {
  const { t } = useTranslation();
  const token = getAccessToken();
  const { organizationId } = useOrganization();
  const [days, setDays] = useState(30);

  const summaryQuery = useQuery({
    queryKey: ['revenue-summary', organizationId, days],
    queryFn: () => api.getRevenueSummary(organizationId!, token!, days),
    enabled: Boolean(token && organizationId),
  });

  const data = summaryQuery.data as {
    today?: {
      quotes?: number;
      approvedQuotes?: number;
      approvedAmount?: number;
      payments?: number;
      paidAmount?: number;
    };
    totals?: {
      newPersons?: number;
      quotes?: number;
      approvedQuotes?: number;
      approvedAmount?: number;
      paidAmount?: number;
      payments?: number;
      adSpend?: number;
      formSubmits?: number;
      whatsappClicks?: number;
      phoneClicks?: number;
      totalCalls?: number;
      answeredCalls?: number;
      callAnswerRate?: number;
    };
    kpis?: {
      costPerLead?: number;
      costPerQuote?: number;
      quoteApprovalRate?: number;
      realRoas?: number;
      netRevenue?: number;
      costPerApprovedQuote?: number;
      costPerPayment?: number;
    };
    topChannels?: Array<{
      channel: string;
      persons: number;
      quotes: number;
      approvedQuotes: number;
      approvedAmount: number;
    }>;
  } | undefined;

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">{t('revenueTitle')}</h1>
            <p className="text-muted-foreground mt-1">{t('revenueDesc')}</p>
          </div>
          <div className="flex gap-2">
            {[7, 30, 90].map((d) => (
              <Button
                key={d}
                variant={days === d ? 'default' : 'outline'}
                size="sm"
                onClick={() => setDays(d)}
              >
                {t('revenuePeriod').replace('{days}', String(d))}
              </Button>
            ))}
          </div>
        </div>

        {summaryQuery.isLoading && <Skeleton className="h-48 w-full" />}

        {data && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">{t('revenueToday')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-semibold">{formatCurrency(data.today?.approvedAmount ?? 0)}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {data.today?.approvedQuotes ?? 0} {t('revenueApprovedQuotes').toLowerCase()} ·{' '}
                    {data.today?.quotes ?? 0} {t('revenueQuotes').toLowerCase()}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">{t('revenueApprovedAmount')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-semibold text-emerald-600">
                    {formatCurrency(data.totals?.approvedAmount ?? 0)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {data.totals?.approvedQuotes ?? 0} / {data.totals?.quotes ?? 0} {t('revenueQuotes').toLowerCase()}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">{t('revenueAdSpend')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-semibold">{formatCurrency(data.totals?.adSpend ?? 0)}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('revenueRealRoas')}: {(data.kpis?.realRoas ?? 0).toFixed(2)} {t('roasMultiple')}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">{t('revenueQuoteApprovalRate')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-semibold">{pct(data.kpis?.quoteApprovalRate ?? 0)}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('revenueNewPersons')}: {data.totals?.newPersons ?? 0}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">{t('revenuePaidAmount')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-semibold text-emerald-600">
                    {formatCurrency(data.totals?.paidAmount ?? 0)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {data.totals?.payments ?? 0} tahsilat · {t('revenueRealRoas')}:{' '}
                    {(data.kpis?.realRoas ?? 0).toFixed(2)} {t('roasMultiple')}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">{t('revenueNetRevenue')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-semibold">{formatCurrency(data.kpis?.netRevenue ?? 0)}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('revenueAdSpend')}: {formatCurrency(data.totals?.adSpend ?? 0)}
                  </p>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">{t('revenueTotalCalls')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xl font-semibold">{data.totals?.totalCalls ?? 0}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {data.totals?.answeredCalls ?? 0} {t('revenueAnsweredCalls').toLowerCase()}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">{t('revenueCallAnswerRate')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xl font-semibold">{pct(data.totals?.callAnswerRate ?? 0)}</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">{t('revenueCostPerLead')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xl font-semibold">{formatCurrency(data.kpis?.costPerLead ?? 0)}</p>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">{t('revenueCostPerQuote')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xl font-semibold">{formatCurrency(data.kpis?.costPerQuote ?? 0)}</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">{t('revenueApprovedQuotes')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xl font-semibold">
                    {formatCurrency(data.kpis?.costPerApprovedQuote ?? 0)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">onaylı teklif başına maliyet</p>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>{t('revenueTopChannels')}</CardTitle>
                <CardDescription>{t('revenuePeriod').replace('{days}', String(days))}</CardDescription>
              </CardHeader>
              <CardContent>
                {!data.topChannels?.length && (
                  <p className="text-sm text-muted-foreground">
                    Henüz kanal verisi yok. Site olayları ve teklif import edin.
                  </p>
                )}
                <div className="space-y-2">
                  {data.topChannels?.map((row) => (
                    <div
                      key={row.channel}
                      className="flex items-center justify-between border rounded-lg p-3 text-sm"
                    >
                      <div>
                        <p className="font-medium">{row.channel}</p>
                        <p className="text-xs text-muted-foreground">
                          {row.persons} {t('revenuePersons').toLowerCase()} · {row.quotes}{' '}
                          {t('revenueQuotes').toLowerCase()}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium">{formatCurrency(row.approvedAmount)}</p>
                        <p className="text-xs text-muted-foreground">
                          {row.approvedQuotes} {t('revenueApprovedQuotes').toLowerCase()}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </DashboardShell>
  );
}
