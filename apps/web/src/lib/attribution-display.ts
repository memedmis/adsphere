export type TouchLike = {
  channel?: string;
  utmCampaign?: string;
  utmSource?: string;
  utmMedium?: string;
  landingUrl?: string;
  touchType?: string;
};

export type CanonicalLike = {
  firstUtmSource?: string | null;
  firstUtmMedium?: string | null;
  firstUtmCampaign?: string | null;
  firstLandingUrl?: string | null;
};

const CHANNEL_LABELS: Record<string, string> = {
  'Google Ads': 'Google Reklamı',
  'Organik Arama': 'Google organik arama',
  Direct: 'Doğrudan giriş',
  Meta: 'Meta (Facebook/Instagram)',
  'Meta Ads': 'Meta reklamı',
  YouTube: 'YouTube reklamı',
  WhatsApp: 'WhatsApp',
  Bilinmiyor: 'Kayıt yok',
};

export function formatChannelLabel(channel?: string | null): string | undefined {
  if (!channel?.trim()) return undefined;
  return CHANNEL_LABELS[channel] ?? channel;
}

export function formatConversionStep(step: TouchLike): string {
  if (step.touchType === 'quote') return 'Teklif verildi';
  if (step.touchType === 'payment') return 'Ödeme alındı';
  return formatChannelLabel(step.channel) ?? 'Adım';
}

export function formatTouchSummary(touch?: TouchLike | null): string | null {
  if (!touch) return null;

  const parts: string[] = [];
  const channel = formatChannelLabel(touch.channel);
  if (channel) parts.push(channel);

  if (touch.utmCampaign) parts.push(`Kampanya: ${touch.utmCampaign}`);
  else if (touch.utmSource && touch.utmMedium) {
    parts.push(`${touch.utmSource} / ${touch.utmMedium}`);
  } else if (touch.utmSource) {
    parts.push(`Kaynak: ${touch.utmSource}`);
  }

  if (touch.landingUrl) {
    try {
      parts.push(`Sayfa: ${new URL(touch.landingUrl).pathname}`);
    } catch {
      parts.push(`Sayfa: ${touch.landingUrl}`);
    }
  }

  return parts.length ? parts.join(' · ') : null;
}

export function touchFromCanonical(canonical?: CanonicalLike | null): TouchLike | undefined {
  if (!canonical) return undefined;
  if (!canonical.firstUtmCampaign && !canonical.firstLandingUrl && !canonical.firstUtmSource) {
    return undefined;
  }

  let channel: string | undefined;
  if (canonical.firstUtmMedium === 'cpc') channel = 'Google Reklamı';
  else if (canonical.firstUtmMedium === 'organic') channel = 'Google organik arama';
  else if (canonical.firstUtmSource) channel = canonical.firstUtmSource;

  return {
    channel,
    utmSource: canonical.firstUtmSource ?? undefined,
    utmMedium: canonical.firstUtmMedium ?? undefined,
    utmCampaign: canonical.firstUtmCampaign ?? undefined,
    landingUrl: canonical.firstLandingUrl ?? undefined,
  };
}

export function touchFromTimelineMetadata(metadata: unknown): TouchLike | undefined {
  if (!metadata || typeof metadata !== 'object') return undefined;
  const meta = metadata as Record<string, unknown>;
  const utmCampaign = typeof meta.utmCampaign === 'string' ? meta.utmCampaign : undefined;
  const utmSource = typeof meta.utmSource === 'string' ? meta.utmSource : undefined;
  const utmMedium = typeof meta.utmMedium === 'string' ? meta.utmMedium : undefined;
  const landingUrl = typeof meta.landingUrl === 'string' ? meta.landingUrl : undefined;
  const gclid = typeof meta.gclid === 'string' ? meta.gclid : undefined;

  if (!utmCampaign && !landingUrl && !utmSource && !gclid) return undefined;

  let channel: string | undefined;
  if (gclid || utmMedium === 'cpc') channel = 'Google Reklamı';
  else if (utmMedium === 'organic') channel = 'Google organik arama';

  return { channel, utmCampaign, utmSource, utmMedium, landingUrl };
}

export function resolveTouch(
  primary?: TouchLike | null,
  ...fallbacks: Array<TouchLike | undefined | null>
): TouchLike | undefined {
  if (formatTouchSummary(primary)) return primary ?? undefined;
  for (const fb of fallbacks) {
    if (formatTouchSummary(fb)) return fb ?? undefined;
  }
  return undefined;
}

export function resolveChannelPath(
  channelPath?: string[] | null,
  timeline?: Array<{ metadata?: unknown }>,
): string[] {
  if (channelPath?.length) {
    return channelPath.map((c) => formatChannelLabel(c) ?? c);
  }

  const fromTimeline: string[] = [];
  for (const item of timeline ?? []) {
    const touch = touchFromTimelineMetadata(item.metadata);
    const label = formatChannelLabel(touch?.channel);
    if (label && !fromTimeline.includes(label)) fromTimeline.push(label);
  }
  return fromTimeline;
}
