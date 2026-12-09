import { Injectable } from '@nestjs/common';
import { EventSource, MarketingEventType } from '@prisma/client';
import { IngestEventDto } from '@/modules/events/dto/ingest-event.dto';
import { ParsedFormLead } from '../types/parsed-form-lead.types';

@Injectable()
export class FormLeadNormalizerService {
  toIngestEvent(parsed: ParsedFormLead, emailMessageId: string, parserId: string): IngestEventDto {
    const occurredAt = parsed.form.submittedAt?.toISOString();

    return {
      source: EventSource.FORM,
      eventType: MarketingEventType.LEAD_CREATED,
      occurredAt,
      displayName: parsed.person.displayName,
      phone: parsed.person.phone,
      email: parsed.person.email,
      gclid: parsed.tracking.gclid,
      yclid: parsed.tracking.yclid,
      fbclid: parsed.tracking.fbclid,
      sessionId: parsed.tracking.sessionId,
      ipAddress: parsed.technical.ip,
      utmSource: parsed.tracking.utmSource,
      utmMedium: parsed.tracking.utmMedium,
      utmCampaign: parsed.tracking.utmCampaign,
      utmContent: parsed.tracking.utmContent,
      utmTerm: parsed.tracking.utmTerm,
      landingUrl: parsed.form.pageUrl,
      referrer: parsed.tracking.referer,
      payload: {
        emailMessageId,
        parserId,
        formType: parsed.form.formType,
        site: parsed.form.site,
        language: parsed.form.language,
        landingPath: parsed.form.landingPath,
        gbraid: parsed.tracking.gbraid,
        wbraid: parsed.tracking.wbraid,
        gadCampaignId: parsed.tracking.gadCampaignId,
        gadSource: parsed.tracking.gadSource,
        userAgent: parsed.technical.userAgent,
        browser: parsed.technical.browser,
        device: parsed.technical.device,
        os: parsed.technical.os,
        rawFields: parsed.rawFields,
        ingestChannel: 'email',
      },
    };
  }
}
