'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarRange,
  ChevronRight,
  Link2,
  Megaphone,
  TrendingUp,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { MetricCard } from '@/components/dashboard/metric-card';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { useOrganization } from '@/components/providers/organization-provider';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { formatCurrency, cn } from '@/lib/utils';

type PeriodPreset = 'this-month' | 'last-month';

type MonthEndData = {
  period?: { startDate: string; endDate: string };
  generatedAt?: string;
  matching?: {
    totalMatchedPersons?: number;
    totalMatchedDecisions?: number;
    matchedQuotes?: number;
    pendingReview?: number;
    averageConfidenceScore?: number;
  };
  revenue?: {
    newPersons?: number;
    quotes?: number;
    approvedQuotes?: number;
    approvedAmount?: number;
    payments?: number;
    paidAmount?: number;
    leads?: number;
    formSubmits?: number;
    whatsappClicks?: number;
    phoneClicks?: number;
    totalCalls?: number;
    answeredCalls?: number;
  };
  adSpend?: {
    google?: number;
    meta?: number;
    total?: number;
    byProvider?: Array<{ provider: string; accountName: string; spend: number }>;
  };
  kpis?: {
    realRoas?: number;
    netRevenue?: number;
    costPerLead?: number;
    quoteApprovalRate?: number;
    costPerPayment?: number;
  };
};

function toIsoDate(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getMonthRange(monthOffset: number) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const end = new Date(now.getFullYear(), now.getMonth() + monthOffset + 1, 0);
  const label = start.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' });
  return {
    startDate: toIsoDate(start),
    endDate: toIsoDate(end),
    label: label.charAt(0).toUpperCase() + label.slice(1),
  };
}

function pct(value: number) {
  return `${(value * 100).toFixed(1)}%`;
}

function providerLabel(provider: string) {
  if (provider === 'GOOGLE_ADS') return 'Google Ads';
  if (provider === 'META_ADS') return 'Meta Ads';
  return provider;
}

export default function MonthEndSummaryPage() {
  const token = getAccessToken();
  const { organizationId } = useOrganization();
  const [preset, setPreset] = useState<PeriodPreset>('last-month');

  const period = useMemo(
    () => getMonthRange(preset === 'this-month' ? 0 : -1),
    [preset],
  );

  const summaryQuery = useQuery({
    queryKey: ['month-end-summary', organizationId, period.startDate, period.endDate],
    queryFn: () =>
      api.getMonthEndSummary(organizationId!, token!, period.startDate, period.endDate),
    enabled: Boolean(token && organizationId),
  });

  const data = summaryQuery.data as MonthEndData | undefined;
  const netRevenue = data?.kpis?.netRevenue ?? 0;
  const isProfit = netRevenue >= 0;

  return (
    <DashboardShell>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="gap-1 font-normal">
                <CalendarRange className="h-3.5 w-3.5" />
                Ay Sonu Özeti
              </Badge>
            </div>
            <h1 className="text-3xl font-bold tracking-tight">{period.label}</h1>
            <p className="max-w-2xl text-sm text-muted-foreground">
              Seçilen dönem için eşleşme, reklam harcaması, tahsilat ve net kazancı tek ekranda
              görüntüleyin. Veriler kişi, timeline ve CRM kayıtlarından üretilir.
            </p>
            {data?.period && (
              <p className="text-xs text-muted-foreground">
                {data.period.startDate} — {data.period.endDate}
                {data.generatedAt && (
                  <> · Güncellendi: {new Date(data.generatedAt).toLocaleString('tr-TR')}</>
                )}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant={preset === 'last-month' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setPreset('last-month')}
            >
              Geçen Ay
            </Button>
            <Button
              variant={preset === 'this-month' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setPreset('this-month')}
            >
              Bu Ay
            </Button>
          </div>
        </div>

        {summaryQuery.isLoading && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-28 w-full rounded-xl" />
            ))}
          </div>
        )}

        {summaryQuery.isError && (
          <Card className="border-destructive/40 bg-destructive/5">
            <CardContent className="py-6 text-sm text-destructive">
              Ay sonu özeti yüklenemedi. API sunucusunun çalıştığından emin olun.
            </CardContent>
          </Card>
        )}

        {data && (
          <>
            {/* Hero KPIs */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                title="Net Kazanç"
                value={formatCurrency(netRevenue, 'TRY')}
                subtitle={`Tahsilat − reklam harcaması · ${isProfit ? 'Kâr' : 'Zarar'}`}
                icon={isProfit ? ArrowUpRight : ArrowDownRight}
                accent={isProfit ? 'chart-2' : 'chart-5'}
                loading={summaryQuery.isLoading}
              />
              <MetricCard
                title="Reklam Harcaması"
                value={formatCurrency(data.adSpend?.total ?? 0, 'TRY')}
                subtitle={`Google ${formatCurrency(data.adSpend?.google ?? 0, 'TRY')} · Meta ${formatCurrency(data.adSpend?.meta ?? 0, 'TRY')}`}
                icon={Megaphone}
                accent="chart-4"
              />
              <MetricCard
                title="Tahsil Edilen"
                value={formatCurrency(data.revenue?.paidAmount ?? 0, 'TRY')}
                subtitle={`${data.revenue?.payments ?? 0} tahsilat · Onaylı ciro ${formatCurrency(data.revenue?.approvedAmount ?? 0, 'TRY')}`}
                icon={Wallet}
                accent="chart-3"
              />
              <MetricCard
                title="ROAS"
                value={`${(data.kpis?.realRoas ?? 0).toFixed(2)}x`}
                subtitle={`Lead başına maliyet: ${formatCurrency(data.kpis?.costPerLead ?? 0, 'TRY')}`}
                icon={TrendingUp}
                accent="primary"
              />
            </div>

            {/* Matching + CRM */}
            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="border-border/80 shadow-card">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2 text-lg">
                        <Link2 className="h-5 w-5 text-purple-500" />
                        Eşleştirme
                      </CardTitle>
                      <CardDescription>Dönem içinde tamamlanan kimlik eşleşmeleri</CardDescription>
                    </div>
                    <Link
                      href="/dashboard/matching"
                      className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}
                    >
                      Detay <ChevronRight className="ml-1 h-4 w-4" />
                    </Link>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border bg-muted/20 p-4">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Eşleşen Kişi
                      </p>
                      <p className="mt-1 text-2xl font-bold tabular-nums">
                        {data.matching?.totalMatchedPersons ?? 0}
                      </p>
                    </div>
                    <div className="rounded-lg border bg-muted/20 p-4">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Eşleşme Kararı
                      </p>
                      <p className="mt-1 text-2xl font-bold tabular-nums">
                        {data.matching?.totalMatchedDecisions ?? 0}
                      </p>
                    </div>
                    <div className="rounded-lg border bg-muted/20 p-4">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Eşleşen Teklif
                      </p>
                      <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-600">
                        {data.matching?.matchedQuotes ?? 0}
                      </p>
                    </div>
                    <div className="rounded-lg border bg-muted/20 p-4">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Güven Skoru
                      </p>
                      <p className="mt-1 text-2xl font-bold tabular-nums">
                        {data.matching?.averageConfidenceScore ?? 0}%
                      </p>
                      {(data.matching?.pendingReview ?? 0) > 0 && (
                        <p className="mt-1 text-xs text-amber-600">
                          {data.matching?.pendingReview} manuel inceleme bekliyor
                        </p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-border/80 shadow-card">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2 text-lg">
                        <UserCheck className="h-5 w-5 text-sky-500" />
                        CRM & Lead
                      </CardTitle>
                      <CardDescription>Teklif, lead ve dönüşüm metrikleri</CardDescription>
                    </div>
                    <Link
                      href="/dashboard/revenue"
                      className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}
                    >
                      Ciro <ChevronRight className="ml-1 h-4 w-4" />
                    </Link>
                  </div>
                </CardHeader>
                <CardContent>
                  <dl className="space-y-3 text-sm">
                    {[
                      { label: 'Yeni kişi', value: data.revenue?.newPersons ?? 0 },
                      { label: 'Toplam lead', value: data.revenue?.leads ?? 0 },
                      { label: 'Teklif', value: data.revenue?.quotes ?? 0 },
                      { label: 'Onaylı teklif', value: data.revenue?.approvedQuotes ?? 0 },
                      { label: 'Teklif onay oranı', value: pct(data.kpis?.quoteApprovalRate ?? 0) },
                      { label: 'Form gönderimi', value: data.revenue?.formSubmits ?? 0 },
                      { label: 'WhatsApp tıklama', value: data.revenue?.whatsappClicks ?? 0 },
                      { label: 'Telefon tıklama', value: data.revenue?.phoneClicks ?? 0 },
                      {
                        label: 'Cevaplanan arama',
                        value: `${data.revenue?.answeredCalls ?? 0} / ${data.revenue?.totalCalls ?? 0}`,
                      },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between border-b border-border/50 pb-2 last:border-0"
                      >
                        <dt className="text-muted-foreground">{row.label}</dt>
                        <dd className="font-semibold tabular-nums">{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                </CardContent>
              </Card>
            </div>

            {/* Ad spend breakdown */}
            <Card className="border-border/80 shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Megaphone className="h-5 w-5 text-amber-500" />
                  Reklam Harcaması Dağılımı
                </CardTitle>
                <CardDescription>
                  Seçilen ay için kanal bazlı harcama (Google saatlik / Meta günlük metrikler)
                </CardDescription>
              </CardHeader>
              <CardContent>
                {(data.adSpend?.byProvider?.length ?? 0) === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Bu dönem için reklam harcaması kaydı bulunamadı. Entegrasyonlar sayfasından
                    Google Ads veya Meta bağlantısını kontrol edin.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[480px] text-sm">
                      <thead>
                        <tr className="border-b text-left text-muted-foreground">
                          <th className="pb-3 pr-4 font-medium">Kanal</th>
                          <th className="pb-3 pr-4 font-medium">Hesap</th>
                          <th className="pb-3 text-right font-medium">Harcama (TL)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.adSpend?.byProvider?.map((row) => (
                          <tr key={`${row.provider}-${row.accountName}`} className="border-b border-border/40">
                            <td className="py-3 pr-4">
                              <Badge variant="secondary" className="font-normal">
                                {providerLabel(row.provider)}
                              </Badge>
                            </td>
                            <td className="py-3 pr-4">{row.accountName}</td>
                            <td className="py-3 text-right font-semibold tabular-nums">
                              {formatCurrency(row.spend, 'TRY')}
                            </td>
                          </tr>
                        ))}
                        <tr>
                          <td colSpan={2} className="pt-4 font-medium">
                            Toplam
                          </td>
                          <td className="pt-4 text-right text-lg font-bold tabular-nums">
                            {formatCurrency(data.adSpend?.total ?? 0, 'TRY')}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Quick links */}
            <div className="flex flex-wrap gap-2">
              {[
                { href: '/dashboard/matching', label: 'Eşleştirme Merkezi' },
                { href: '/dashboard/quotes', label: 'Teklifler' },
                { href: '/dashboard/payments', label: 'Tahsilatlar' },
                { href: '/dashboard/reports', label: 'Rapor İndir' },
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
    </DashboardShell>
  );
}
