'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { useTranslation } from '@/hooks/use-translation';
import { formatCurrency } from '@/lib/utils';
import {
  formatConversionStep,
  formatTouchSummary,
  resolveChannelPath,
  resolveTouch,
  touchFromCanonical,
  touchFromTimelineMetadata,
  type TouchLike,
} from '@/lib/attribution-display';

export default function PersonJourneyPage() {
  const { t } = useTranslation();
  const token = getAccessToken();
  const params = useParams();
  const personId = String(params.personId);

  const journeyQuery = useQuery({
    queryKey: ['person-journey', personId],
    queryFn: () => api.getPersonJourney(personId, token!),
    enabled: Boolean(token && personId),
  });

  const attributionQuery = useQuery({
    queryKey: ['person-attribution', personId],
    queryFn: () => api.getPersonAttribution(personId, token!),
    enabled: Boolean(token && personId),
  });

  const person = journeyQuery.data?.person as {
    displayName?: string;
    primaryPhone?: string;
    primaryEmail?: string;
  } | undefined;
  const stats = journeyQuery.data?.stats as Record<string, number> | undefined;
  const timeline = journeyQuery.data?.timeline ?? [];
  const canonicalAttribution = journeyQuery.data?.canonicalAttribution as {
    firstUtmCampaign?: string;
    firstUtmSource?: string;
    firstGclid?: string;
    gaClientId?: string;
    firstLandingUrl?: string;
    firstTouchAt?: string;
  } | null | undefined;
  const attribution = attributionQuery.data as {
    firstTouch?: TouchLike;
    lastTouchBeforeQuote?: TouchLike;
    lastTouchBeforePayment?: TouchLike;
    lastTouch?: TouchLike;
    channelPath?: string[];
    paidTotal?: number;
    paymentCount?: number;
    quoteCount?: number;
    touchCount?: number;
    conversionPath?: Array<TouchLike & { occurredAt?: string }>;
    dataQuality?: {
      hasMarketingTouches?: boolean;
      hasQuotes?: boolean;
      missingUtm?: boolean;
    };
  } | undefined;

  const canonicalTouch = touchFromCanonical(canonicalAttribution);
  const firstTimelineTouch = timeline
    .map((item) => touchFromTimelineMetadata((item as { metadata?: unknown }).metadata))
    .find((touch) => Boolean(formatTouchSummary(touch)));

  const resolvedFirstTouch = resolveTouch(attribution?.firstTouch, canonicalTouch, firstTimelineTouch);
  const resolvedLastBeforeQuote = resolveTouch(
    attribution?.lastTouchBeforeQuote,
    resolvedFirstTouch,
    canonicalTouch,
  );
  const resolvedLastTouch = resolveTouch(attribution?.lastTouch, resolvedFirstTouch, canonicalTouch);
  const resolvedChannelPath = resolveChannelPath(attribution?.channelPath, timeline);

  function displayTouch(touch?: TouchLike | null) {
    return formatTouchSummary(touch) ?? t('attributionUnknown');
  }

  function readMetadataString(metadata: unknown, key: string): string | undefined {
    if (!metadata || typeof metadata !== 'object') return undefined;
    const value = (metadata as Record<string, unknown>)[key];
    return typeof value === 'string' && value.trim() ? value.trim() : undefined;
  }

  function timelineMetaLine(metadata: unknown) {
    const landingUrl = readMetadataString(metadata, 'landingUrl');
    const utmCampaign = readMetadataString(metadata, 'utmCampaign');
    const utmSource = readMetadataString(metadata, 'utmSource');
    const parts: string[] = [];
    if (landingUrl) {
      try {
        parts.push(`${t('journeyTimelineLandingUrl')}: ${new URL(landingUrl).pathname}`);
      } catch {
        parts.push(`${t('journeyTimelineLandingUrl')}: ${landingUrl}`);
      }
    }
    if (utmCampaign) parts.push(`${t('journeyTimelineCampaign')}: ${utmCampaign}`);
    else if (utmSource) parts.push(`${t('journeyTimelineCampaign')}: ${utmSource}`);
    return parts.join(' · ');
  }

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/journey"
            className="inline-flex items-center h-9 rounded-md px-3 text-sm font-medium hover:bg-accent hover:text-accent-foreground"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            {t('backToJourney')}
          </Link>
        </div>

        {journeyQuery.isLoading && <Skeleton className="h-40 w-full" />}

        {person && (
          <div>
            <h1 className="text-2xl font-semibold">
              {person.displayName || person.primaryPhone || person.primaryEmail}
            </h1>
            <p className="text-muted-foreground text-sm">
              {[person.primaryPhone, person.primaryEmail].filter(Boolean).join(' · ')}
            </p>
          </div>
        )}

        {stats && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {t('touchpointCount')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold">{stats.touchpointCount ?? 0}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {t('quoteCount')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold">{stats.quoteCount ?? 0}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {t('totalQuoteAmount')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold">{formatCurrency(stats.totalQuoteAmount ?? 0)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {t('totalPaidAmount')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold text-emerald-600">
                  {formatCurrency(stats.totalPaidAmount ?? 0)}
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        {canonicalAttribution && (
          <Card>
            <CardHeader>
              <CardTitle>{t('canonicalPersonTitle')}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {canonicalAttribution.firstUtmCampaign && (
                <div>
                  <p className="text-xs text-muted-foreground">{t('canonicalFirstCampaign')}</p>
                  <p className="text-sm font-medium mt-1">{canonicalAttribution.firstUtmCampaign}</p>
                </div>
              )}
              {canonicalAttribution.firstGclid && (
                <div>
                  <p className="text-xs text-muted-foreground">{t('canonicalGclid')}</p>
                  <p className="text-sm font-medium mt-1 truncate">{canonicalAttribution.firstGclid}</p>
                </div>
              )}
              {canonicalAttribution.gaClientId && (
                <div>
                  <p className="text-xs text-muted-foreground">{t('canonicalGaClientId')}</p>
                  <p className="text-sm font-medium mt-1 truncate">{canonicalAttribution.gaClientId}</p>
                </div>
              )}
              {canonicalAttribution.firstLandingUrl && (
                <div className="sm:col-span-2">
                  <p className="text-xs text-muted-foreground">{t('canonicalLandingUrl')}</p>
                  <p className="text-sm font-medium mt-1 truncate">{canonicalAttribution.firstLandingUrl}</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {attribution && (
          <Card>
            <CardHeader>
              <CardTitle>{t('attributionTitle')}</CardTitle>
              <p className="text-sm text-muted-foreground">{t('attributionTitleHint')}</p>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              {!resolvedFirstTouch &&
                !attribution.dataQuality?.hasMarketingTouches &&
                attribution.dataQuality?.hasQuotes && (
                <p className="sm:col-span-2 text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
                  {t('attributionNoMarketingSource')}
                </p>
              )}
              <div>
                <p className="text-xs text-muted-foreground">{t('attributionFirstTouch')}</p>
                <p className="text-sm font-medium mt-1">{displayTouch(resolvedFirstTouch)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t('attributionLastBeforeQuote')}</p>
                <p className="text-sm font-medium mt-1">{displayTouch(resolvedLastBeforeQuote)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t('attributionLastBeforePayment')}</p>
                <p className="text-sm font-medium mt-1">
                  {attribution.paidTotal && attribution.paidTotal > 0
                    ? displayTouch(attribution.lastTouchBeforePayment ?? resolvedLastBeforeQuote)
                    : t('attributionNoPayment')}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t('attributionLastTouch')}</p>
                <p className="text-sm font-medium mt-1">{displayTouch(resolvedLastTouch)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t('attributionPaidTotal')}</p>
                <p className="text-sm font-medium mt-1">
                  {attribution.paidTotal && attribution.paidTotal > 0
                    ? formatCurrency(attribution.paidTotal)
                    : t('attributionNoPayment')}
                  {attribution.paymentCount
                    ? ` · ${attribution.paymentCount} ${t('attributionPaymentsSuffix')}`
                    : attribution.quoteCount
                      ? ` · ${attribution.quoteCount} ${t('attributionQuotesSuffix')}`
                      : ''}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t('attributionChannelPath')}</p>
                <p className="text-sm font-medium mt-1">
                  {resolvedChannelPath.length
                    ? resolvedChannelPath.join(' → ')
                    : t('attributionUnknown')}
                </p>
              </div>
              {attribution.conversionPath && attribution.conversionPath.length > 0 && (
                <div className="sm:col-span-2">
                  <p className="text-xs text-muted-foreground">{t('attributionConversionPath')}</p>
                  <p className="text-sm font-medium mt-1">
                    {attribution.conversionPath.map((step) => formatConversionStep(step)).join(' → ')}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>{t('journeyTimeline')}</CardTitle>
          </CardHeader>
          <CardContent>
            {timeline.length === 0 && (
              <p className="text-sm text-muted-foreground">{t('journeyNoPersons')}</p>
            )}
            <ol className="relative border-l border-border ml-3 space-y-6">
              {timeline.map((item) => {
                const tp = item as {
                  id: string;
                  title: string;
                  description?: string;
                  occurredAt: string;
                  source: string;
                  metadata?: unknown;
                };
                const metaLine = timelineMetaLine(tp.metadata);
                return (
                  <li key={tp.id} className="ml-6">
                    <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full bg-primary" />
                    <p className="text-sm font-medium">{tp.title}</p>
                    {tp.description && (
                      <p className="text-xs text-muted-foreground mt-0.5">{tp.description}</p>
                    )}
                    {metaLine && (
                      <p className="text-xs text-muted-foreground mt-0.5">{metaLine}</p>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">
                      {new Date(tp.occurredAt).toLocaleString('tr-TR')} · {tp.source}
                    </p>
                  </li>
                );
              })}
            </ol>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
