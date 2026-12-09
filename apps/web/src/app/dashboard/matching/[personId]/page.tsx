'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, XCircle } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';

export default function PersonMatchDetailPage() {
  const token = getAccessToken();
  const params = useParams();
  const personId = String(params.personId);

  const detailQuery = useQuery({
    queryKey: ['person-match-detail', personId],
    queryFn: () => api.getPersonMatchDetail(personId, token!),
    enabled: Boolean(token && personId),
  });

  const data = detailQuery.data as {
    person?: { displayName?: string; primaryPhone?: string; primaryEmail?: string };
    matchConfidence?: {
      score: number;
      bandLabel: string;
      outcomeLabel: string;
      aiSummary?: string;
    };
    evidence?: Array<{ label: string; matched: boolean; weight: number; statusLabel: string }>;
    attribution?: {
      googleCampaign?: string;
      landingPage?: string;
      firstVisit?: string;
      gclid?: string;
    };
    timeline?: Array<{ title?: string; occurredAt?: string }>;
  } | undefined;

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Link href="/dashboard/matching" className="text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Eşleştirme Detayı</h1>
            <p className="text-sm text-muted-foreground">
              {data?.person?.displayName || data?.person?.primaryPhone || personId}
            </p>
          </div>
        </div>

        {detailQuery.isLoading && <Skeleton className="h-48 w-full" />}

        {data?.matchConfidence && (
          <Card>
            <CardHeader>
              <CardTitle>Eşleşme Güveni</CardTitle>
              <CardDescription>{data.matchConfidence.outcomeLabel}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge>%{data.matchConfidence.score}</Badge>
                <span className="text-sm font-medium">{data.matchConfidence.bandLabel}</span>
              </div>
              {data.matchConfidence.aiSummary && (
                <p className="rounded-lg bg-muted/50 p-3 text-sm">{data.matchConfidence.aiSummary}</p>
              )}
            </CardContent>
          </Card>
        )}

        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Attribution</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <Row label="Google Kampanyası" value={data?.attribution?.googleCampaign} />
              <Row label="Landing Page" value={data?.attribution?.landingPage} />
              <Row label="gclid" value={data?.attribution?.gclid} />
              <Row label="İlk Ziyaret" value={data?.attribution?.firstVisit} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Eşleşme Kanıtları</CardTitle>
              <CardDescription>Her sinyal ayrı değerlendirildi</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {(data?.evidence ?? []).length === 0 && (
                <p className="text-sm text-muted-foreground">Kanıt kaydı bulunamadı.</p>
              )}
              {(data?.evidence ?? []).map((item, idx) => (
                <div key={`${item.label}-${idx}`} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
                  <div className="flex items-center gap-2">
                    {item.matched ? (
                      <CheckCircle2 className="h-4 w-4 text-success" />
                    ) : (
                      <XCircle className="h-4 w-4 text-muted-foreground" />
                    )}
                    <span>{item.label}</span>
                  </div>
                  <span className="text-muted-foreground">{item.matched ? `+${item.weight}` : '—'}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Yolculuk Özeti</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {(data?.timeline ?? []).slice(0, 8).map((item, idx) => (
              <div key={idx} className="flex items-center justify-between border-b py-2 text-sm last:border-0">
                <span>{item.title}</span>
                <span className="text-muted-foreground">
                  {item.occurredAt ? new Date(item.occurredAt).toLocaleString('tr-TR') : '—'}
                </span>
              </div>
            ))}
            <Link href={`/dashboard/journey/${personId}`} className="inline-flex text-sm text-primary hover:underline">
              Tam yolculuğu gör →
            </Link>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value || '—'}</span>
    </div>
  );
}
