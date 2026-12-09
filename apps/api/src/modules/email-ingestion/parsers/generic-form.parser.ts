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
export class GenericFormParser implements FormEmailParser {
  readonly id = 'generic';
  readonly label = 'Generic HTML Form';

  detect(ctx: MailParseContext): number {
    const text = ctx.textBody || (ctx.htmlBody ? stripHtml(ctx.htmlBody) : '');
    const fields = extractLabelValueFields(text);
    const hasPhone = Boolean(pickField(fields, 'phone'));
    const hasEmail = Boolean(pickField(fields, 'email'));
    if (hasPhone && hasEmail) return 45;
    if (hasPhone || hasEmail) return 25;
    return 10;
  }

  parse(ctx: MailParseContext): ParsedFormLead | null {
    const text = ctx.textBody || (ctx.htmlBody ? stripHtml(ctx.htmlBody) : '');
    const fields = extractLabelValueFields(text);
    if (!pickField(fields, 'phone') && !pickField(fields, 'email')) return null;

    const pageUrl = pickField(fields, 'pageUrl');
    const urlTracking = parseUrlTracking(pageUrl);

    return {
      person: {
        displayName: pickField(fields, 'displayName'),
        phone: pickField(fields, 'phone'),
        email: pickField(fields, 'email'),
      },
      form: {
        submittedAt:
          parseFormDateTime(pickField(fields, 'date'), pickField(fields, 'time')) ?? ctx.receivedAt,
        site: pickField(fields, 'site'),
        language: pickField(fields, 'language'),
        formType: pickField(fields, 'formType') ?? 'generic',
        landingPath: urlTracking.landingPath,
        pageUrl,
      },
      tracking: {
        utmSource: pickField(fields, 'utmSource') ?? urlTracking.utmSource,
        utmMedium: pickField(fields, 'utmMedium') ?? urlTracking.utmMedium,
        utmCampaign: pickField(fields, 'utmCampaign') ?? urlTracking.utmCampaign,
        utmContent: pickField(fields, 'utmContent') ?? urlTracking.utmContent,
        utmTerm: pickField(fields, 'utmTerm') ?? urlTracking.utmTerm,
        gclid: pickField(fields, 'gclid') ?? urlTracking.gclid,
        gbraid: pickField(fields, 'gbraid') ?? urlTracking.gbraid,
        wbraid: pickField(fields, 'wbraid') ?? urlTracking.wbraid,
        fbclid: pickField(fields, 'fbclid') ?? urlTracking.fbclid,
        yclid: pickField(fields, 'yclid') ?? urlTracking.yclid,
        gadCampaignId: pickField(fields, 'gadCampaignId') ?? urlTracking.gadCampaignId,
        gadSource: pickField(fields, 'gadSource') ?? urlTracking.gadSource,
        referer: pickField(fields, 'referer'),
      },
      technical: {
        ip: pickField(fields, 'ip'),
        userAgent: pickField(fields, 'userAgent'),
      },
      rawFields: fields,
    };
  }
}
