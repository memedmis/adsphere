import {
  EventSource,
  MarketingEventType,
  TimelineEntryKind,
  Touchpoint,
  CallLog,
} from '@prisma/client';

export function resolveTimelineKind(touchpoint: Pick<
  Touchpoint,
  'paymentId' | 'quoteId' | 'source' | 'metadata'
>): TimelineEntryKind {
  if (touchpoint.paymentId) return TimelineEntryKind.PAYMENT;
  if (touchpoint.quoteId) return TimelineEntryKind.QUOTE;

  const metadata = touchpoint.metadata as { callLogId?: string } | null;
  if (metadata?.callLogId || touchpoint.source === EventSource.PHONE) {
    return TimelineEntryKind.CALL;
  }

  return TimelineEntryKind.MARKETING;
}

export function resolveCallLogKind(): TimelineEntryKind {
  return TimelineEntryKind.CALL;
}

export function callLogTitle(call: Pick<CallLog, 'answered' | 'callerPhone' | 'phone'>): string {
  const label = call.answered ? 'Telefon görüşmesi' : 'Cevapsız arama';
  return `${label} — ${call.callerPhone || call.phone}`;
}

export function callLogDescription(call: Pick<
  CallLog,
  'trackingNumber' | 'durationSec' | 'utmCampaign'
>): string | undefined {
  return [
    call.trackingNumber ? `Takip no: ${call.trackingNumber}` : undefined,
    call.durationSec ? `${call.durationSec} sn` : undefined,
    call.utmCampaign ? `Kampanya: ${call.utmCampaign}` : undefined,
  ]
    .filter(Boolean)
    .join(' · ') || undefined;
}

export function callLogEventType(answered: boolean): MarketingEventType {
  return answered ? MarketingEventType.LEAD_CREATED : MarketingEventType.PHONE_CLICK;
}
