'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, ExternalLink } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useOrganization } from '@/components/providers/organization-provider';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';

type DrilldownLevel = 'campaigns' | 'keywords' | 'persons' | 'person';

interface DrilldownState {
  level: DrilldownLevel;
  campaign?: string;
  keyword?: string;
  personId?: string;
}

function AttributionDrilldown({ organizationId, token }: { organizationId: string; token: string }) {
  const [state, setState] = useState<DrilldownState>({ level: 'campaigns' });

  const campaignsQuery = useQuery({
    queryKey: ['drilldown-campaigns', organizationId],
    queryFn: () => api.getDrilldownCampaigns(organizationId, token),
    enabled: state.level === 'campaigns',
  });
  const keywordsQuery = useQuery({
    queryKey: ['drilldown-keywords', organizationId, state.campaign],
    queryFn: () => api.getDrilldownKeywords(organizationId, token, state.campaign!),
    enabled: state.level === 'keywords' && Boolean(state.campaign),
  });
  const personsQuery = useQuery({
    queryKey: ['drilldown-persons', organizationId, state.campaign, state.keyword],
    queryFn: () => api.getDrilldownPersons(organizationId, token, state.campaign!, state.keyword!),
    enabled: state.level === 'persons' && Boolean(state.campaign) && Boolean(state.keyword),
  });
  const personDetailQuery = useQuery({
    queryKey: ['drilldown-person-detail', organizationId, state.personId],
    queryFn: () => api.getDrilldownPersonDetail(organizationId, token, state.personId!),
    enabled: state.level === 'person' && Boolean(state.personId),
  });

  const breadcrumbs: Array<{ label: string; onClick?: () => void }> = [
    { label: 'Kampanyalar', onClick: () => setState({ level: 'campaigns' }) },
  ];
  if (state.campaign) {
    breadcrumbs.push({
      label: state.campaign,
      onClick: () => setState({ level: 'keywords', campaign: state.campaign }),
    });
  }
  if (state.keyword) {
    breadcrumbs.push({
      label: state.keyword,
      onClick: () => setState({ level: 'persons', campaign: state.campaign, keyword: state.keyword }),
    });
  }
  if (state.level === 'person') {
    breadcrumbs.push({ label: 'Kişi Detayı' });
  }

  const isLoading =
    (state.level === 'campaigns' && campaignsQuery.isLoading) ||
    (state.level === 'keywords' && keywordsQuery.isLoading) ||
    (state.level === 'persons' && personsQuery.isLoading) ||
    (state.level === 'person' && personDetailQuery.isLoading);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Drill-Down: Kampanya → Keyword → Kişi → Kayıt</CardTitle>
        <CardDescription>
          ROAS'ı üreten kampanyadan, o kampanyaya bağlı kişiye, kişinin teklif/ödeme/offline conversion
          kayıtlarına ve provider yanıtına kadar tam izlenebilirlik.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <nav className="flex flex-wrap items-center gap-1 text-sm">
          {breadcrumbs.map((crumb, idx) => (
            <span key={idx} className="flex items-center gap-1">
              {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
              {crumb.onClick ? (
                <button
                  onClick={crumb.onClick}
                  className="text-primary hover:underline underline-offset-2"
                >
                  {crumb.label}
                </button>
              ) : (
                <span className="font-medium">{crumb.label}</span>
              )}
            </span>
          ))}
        </nav>

        {isLoading && <Skeleton className="h-32 w-full" />}

        {state.level === 'campaigns' && campaignsQuery.data && (
          <div className="divide-y rounded-md border">
            {campaignsQuery.data.length === 0 && (
              <p className="p-4 text-sm text-muted-foreground">UTM kampanya verisi bulunamadı.</p>
            )}
            {campaignsQuery.data.map((row) => (
              <button
                key={row.campaign}
                onClick={() => setState({ level: 'keywords', campaign: row.campaign })}
                className="flex w-full items-center justify-between px-4 py-3 text-left text-sm hover:bg-accent"
              >
                <span className="font-medium">{row.campaign}</span>
                <span className="flex gap-4 text-muted-foreground">
                  <span>{row.touchpoints} touchpoint</span>
                  <span>{row.persons} kişi</span>
                  <span className="font-medium text-foreground">{formatCurrency(row.revenue)}</span>
                </span>
              </button>
            ))}
          </div>
        )}

        {state.level === 'keywords' && keywordsQuery.data && (
          <div className="divide-y rounded-md border">
            {keywordsQuery.data.length === 0 && (
              <p className="p-4 text-sm text-muted-foreground">Bu kampanya için keyword/search term verisi yok.</p>
            )}
            {keywordsQuery.data.map((row) => (
              <button
                key={row.keyword}
                onClick={() =>
                  setState({ level: 'persons', campaign: state.campaign, keyword: row.keyword })
                }
                className="flex w-full items-center justify-between px-4 py-3 text-left text-sm hover:bg-accent"
              >
                <span className="font-medium">{row.keyword}</span>
                <span className="flex gap-4 text-muted-foreground">
                  <span>{row.touchpoints} touchpoint</span>
                  <span>{row.persons} kişi</span>
                  <span className="font-medium text-foreground">{formatCurrency(row.revenue)}</span>
                </span>
              </button>
            ))}
          </div>
        )}

        {state.level === 'persons' && personsQuery.data && (
          <div className="divide-y rounded-md border">
            {personsQuery.data.length === 0 && (
              <p className="p-4 text-sm text-muted-foreground">Bu keyword için eşleşen kişi yok.</p>
            )}
            {personsQuery.data.map((row) => (
              <div key={row.personId} className="flex items-center justify-between px-4 py-3 text-sm">
                <button
                  onClick={() => setState({ ...state, level: 'person', personId: row.personId })}
                  className="text-left font-medium text-primary hover:underline underline-offset-2"
                >
                  {row.email || row.phone || row.personId}
                </button>
                <span className="flex items-center gap-4 text-muted-foreground">
                  <span>{row.quotes} teklif</span>
                  <span>{row.payments} ödeme</span>
                  <span>{row.offlineConversions} offline conv.</span>
                  <span className="font-medium text-foreground">{formatCurrency(row.revenue)}</span>
                </span>
              </div>
            ))}
          </div>
        )}

        {state.level === 'person' && personDetailQuery.data && (
          <PersonDrilldownDetail
            detail={personDetailQuery.data as PersonDetailShape}
            personId={state.personId!}
          />
        )}
      </CardContent>
    </Card>
  );
}

interface PersonDetailShape {
  person?: { id: string; primaryEmail?: string | null; primaryPhone?: string | null } | null;
  quotes?: Array<{ id: string; amount: number; status: string; createdAt: string }>;
  payments?: Array<{ id: string; amount: number; status: string; createdAt: string }>;
  offlineConversions?: Array<{
    id: string;
    conversionType: string;
    status: string;
    createdAt: string;
    deliveries?: Array<{
      id: string;
      provider: string;
      status: string;
      httpStatus?: number | null;
      attempt: number;
      responsePayload?: unknown;
      createdAt: string;
    }>;
  }>;
  snapshots?: Array<{ id: string; confidence: number; confidenceBreakdown?: unknown; createdAt: string }>;
}

function PersonDrilldownDetail({ detail, personId }: { detail: PersonDetailShape; personId: string }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-md border bg-muted/30 px-4 py-3">
        <div>
          <p className="font-medium">{detail.person?.primaryEmail || detail.person?.primaryPhone || personId}</p>
          <p className="text-xs text-muted-foreground">Lead → Quote → Payment → Offline Conversion → Provider</p>
        </div>
        <Link
          href={`/dashboard/journey/${personId}`}
          className="inline-flex items-center gap-1 text-sm text-primary hover:underline underline-offset-2"
        >
          Tam Journey <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <p className="mb-2 text-xs font-medium uppercase text-muted-foreground">Quote / Payment</p>
          <div className="space-y-2 text-sm">
            {(detail.quotes ?? []).map((q) => (
              <div key={q.id} className="flex justify-between rounded border px-3 py-2">
                <span>Quote · {q.status}</span>
                <span>{formatCurrency(q.amount)}</span>
              </div>
            ))}
            {(detail.payments ?? []).map((p) => (
              <div key={p.id} className="flex justify-between rounded border px-3 py-2">
                <span>Payment · {p.status}</span>
                <span>{formatCurrency(p.amount)}</span>
              </div>
            ))}
            {(detail.quotes ?? []).length === 0 && (detail.payments ?? []).length === 0 && (
              <p className="text-muted-foreground">Kayıt yok.</p>
            )}
          </div>

          {(detail.snapshots ?? []).length > 0 && (
            <>
              <p className="mb-2 mt-4 text-xs font-medium uppercase text-muted-foreground">
                Attribution Snapshot (Confidence Evidence)
              </p>
              <div className="space-y-2 text-sm">
                {(detail.snapshots ?? []).slice(0, 5).map((s) => (
                  <div key={s.id} className="rounded border px-3 py-2">
                    <div className="flex justify-between">
                      <span>Confidence</span>
                      <span className="font-medium">{s.confidence}</span>
                    </div>
                    {Array.isArray(s.confidenceBreakdown) && (
                      <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                        {(s.confidenceBreakdown as Array<{ signal: string; score: number }>).map((sig) => (
                          <li key={sig.signal} className="flex justify-between">
                            <span>{sig.signal}</span>
                            <span>+{sig.score}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div>
          <p className="mb-2 text-xs font-medium uppercase text-muted-foreground">
            Offline Conversion → Provider Response
          </p>
          <div className="space-y-3 text-sm">
            {(detail.offlineConversions ?? []).length === 0 && (
              <p className="text-muted-foreground">Offline conversion kaydı yok.</p>
            )}
            {(detail.offlineConversions ?? []).map((oc) => (
              <div key={oc.id} className="rounded border px-3 py-2">
                <div className="flex justify-between font-medium">
                  <span>{oc.conversionType}</span>
                  <span>{oc.status}</span>
                </div>
                <div className="mt-1 space-y-1">
                  {(oc.deliveries ?? []).map((d) => (
                    <div key={d.id} className="flex justify-between rounded bg-muted/40 px-2 py-1 text-xs">
                      <span>
                        {d.provider} · attempt {d.attempt} · {d.status}
                        {d.httpStatus ? ` (HTTP ${d.httpStatus})` : ''}
                      </span>
                      <span className="text-muted-foreground">
                        {new Date(d.createdAt).toLocaleString('tr-TR')}
                      </span>
                    </div>
                  ))}
                  {(oc.deliveries ?? []).length === 0 && (
                    <p className="text-xs text-muted-foreground">Henüz delivery denemesi yok.</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AttributionPage() {
  const { organizationId } = useOrganization();
  const token = getAccessToken();
  const overview = useQuery({
    queryKey: ['enterprise-attribution-overview', organizationId],
    queryFn: () => api.getEnterpriseAttributionOverview(organizationId!, token!),
    enabled: Boolean(organizationId && token),
  });
  const data = overview.data;
  const cards = data
    ? [
        ['Visitors', data.visitors],
        ['Sessions', data.sessions],
        ['Leads', data.leads],
        ['Quotes', data.quotes],
        ['Payments', data.payments],
        ['Revenue', formatCurrency(data.revenue)],
        ['Conversion Rate', `${(data.conversionRate * 100).toFixed(1)}%`],
        ['Confidence Average', `${data.averageConfidence.toFixed(0)} / 100`],
        ['Offline Conversion Success', `${(data.offlineConversionSuccess * 100).toFixed(1)}%`],
      ]
    : [];

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Enterprise Attribution</h1>
          <p className="mt-1 text-muted-foreground">
            Conversionlar Person ve Timeline projeksiyonundan; maliyet provider sync verilerinden okunur.
          </p>
        </div>
        {overview.isLoading && <Skeleton className="h-48 w-full" />}
        {data && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {cards.map(([label, value]) => (
                <Card key={label}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm text-muted-foreground">{label}</CardTitle>
                  </CardHeader>
                  <CardContent><p className="text-2xl font-semibold">{value}</p></CardContent>
                </Card>
              ))}
            </div>
            <Card>
              <CardHeader>
                <CardTitle>Veri kapsamı</CardTitle>
                <CardDescription>Source: {data.source}</CardDescription>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Attribution modeli ve offline conversion kuyruğu API üzerinden yönetilir. Sankey, cohort,
                retention ve heatmap görünümleri warehouse projection doğrulaması tamamlandığında açılır.
              </CardContent>
            </Card>
            {organizationId && token && (
              <AttributionDrilldown organizationId={organizationId} token={token} />
            )}
          </>
        )}
      </div>
    </DashboardShell>
  );
}
