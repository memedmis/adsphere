import { Injectable } from '@nestjs/common';
import {
  extractLabelValueFields,
  parseFormDateTime,
  pickField,
  stripHtml,
} from '../utils/form-field-parser.util';
import { parseUrlTracking } from '../utils/url-tracking-parser.util';
import { FormEmailParser } from './form-email-parser.interface';
import { MailParseContext, ParsedFormLead } from '../types/parsed-form-lead.types';

@Injectable()
export class ElementorFormParser implements FormEmailParser {
  readonly id = 'elementor';
  readonly label = 'Elementor Form';

  detect(ctx: MailParseContext): number {
    const haystack = `${ctx.subject ?? ''}\n${ctx.textBody ?? ''}\n${ctx.htmlBody ?? ''}`.toLowerCase();
    let score = 0;
    if (haystack.includes('elementor')) score += 40;
    if (haystack.includes('page url')) score += 25;
    if (haystack.includes('tam adı') || haystack.includes('tam adi')) score += 20;
    if (haystack.includes('e-posta') || haystack.includes('e posta')) score += 15;
    if (haystack.includes('utm_source') || haystack.includes('gclid')) score += 10;
    return Math.min(score, 100);
  }

  parse(ctx: MailParseContext): ParsedFormLead | null {
    const text = ctx.textBody || (ctx.htmlBody ? stripHtml(ctx.htmlBody) : '');
    if (!text.trim()) return null;

    const fields = extractLabelValueFields(text);
    if (Object.keys(fields).length < 2) return null;

    const pageUrl = pickField(fields, 'pageUrl');
    const urlTracking = parseUrlTracking(pageUrl);
    const submittedAt =
      parseFormDateTime(pickField(fields, 'date'), pickField(fields, 'time')) ?? ctx.receivedAt;

    const rawFields = { ...fields };
    const trackingFromFields = {
      utmSource: pickField(fields, 'utmSource'),
      utmMedium: pickField(fields, 'utmMedium'),
      utmCampaign: pickField(fields, 'utmCampaign'),
      utmContent: pickField(fields, 'utmContent'),
      utmTerm: pickField(fields, 'utmTerm'),
      gclid: pickField(fields, 'gclid'),
      gbraid: pickField(fields, 'gbraid'),
      wbraid: pickField(fields, 'wbraid'),
      fbclid: pickField(fields, 'fbclid'),
      yclid: pickField(fields, 'yclid'),
      gadCampaignId: pickField(fields, 'gadCampaignId'),
      gadSource: pickField(fields, 'gadSource'),
      referer: pickField(fields, 'referer'),
    };

    return {
      person: {
        displayName: pickField(fields, 'displayName'),
        phone: pickField(fields, 'phone'),
        email: pickField(fields, 'email'),
      },
      form: {
        submittedAt,
        site: pickField(fields, 'site'),
        language: pickField(fields, 'language'),
        formType: pickField(fields, 'formType') ?? 'elementor',
        landingPath: urlTracking.landingPath,
        pageUrl,
      },
      tracking: {
        ...trackingFromFields,
        ...urlTracking,
        utmSource: trackingFromFields.utmSource ?? urlTracking.utmSource,
        utmMedium: trackingFromFields.utmMedium ?? urlTracking.utmMedium,
        utmCampaign: trackingFromFields.utmCampaign ?? urlTracking.utmCampaign,
        utmContent: trackingFromFields.utmContent ?? urlTracking.utmContent,
        utmTerm: trackingFromFields.utmTerm ?? urlTracking.utmTerm,
        gclid: trackingFromFields.gclid ?? urlTracking.gclid,
        gbraid: trackingFromFields.gbraid ?? urlTracking.gbraid,
        wbraid: trackingFromFields.wbraid ?? urlTracking.wbraid,
        fbclid: trackingFromFields.fbclid ?? urlTracking.fbclid,
        yclid: trackingFromFields.yclid ?? urlTracking.yclid,
        gadCampaignId: trackingFromFields.gadCampaignId ?? urlTracking.gadCampaignId,
        gadSource: trackingFromFields.gadSource ?? urlTracking.gadSource,
      },
      technical: {
        ip: pickField(fields, 'ip'),
        userAgent: pickField(fields, 'userAgent'),
      },
      rawFields,
    };
  }
}
