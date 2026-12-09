export interface UrlTrackingParams {
  landingPath?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  gclid?: string;
  gbraid?: string;
  wbraid?: string;
  fbclid?: string;
  yclid?: string;
  gadCampaignId?: string;
  gadSource?: string;
}

export function parseUrlTracking(pageUrl?: string | null): UrlTrackingParams {
  if (!pageUrl?.trim()) return {};

  try {
    const url = new URL(pageUrl.trim());
    const params = url.searchParams;

    return {
      landingPath: url.pathname || undefined,
      utmSource: params.get('utm_source') || undefined,
      utmMedium: params.get('utm_medium') || undefined,
      utmCampaign: params.get('utm_campaign') || undefined,
      utmContent: params.get('utm_content') || undefined,
      utmTerm: params.get('utm_term') || undefined,
      gclid: params.get('gclid') || undefined,
      gbraid: params.get('gbraid') || undefined,
      wbraid: params.get('wbraid') || undefined,
      fbclid: params.get('fbclid') || undefined,
      yclid: params.get('yclid') || undefined,
      gadCampaignId: params.get('gad_campaignid') || params.get('gad_campaign_id') || undefined,
      gadSource: params.get('gad_source') || undefined,
    };
  } catch {
    return {};
  }
}
