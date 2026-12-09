export interface ParsedFormLead {
  person: {
    displayName?: string;
    phone?: string;
    email?: string;
  };
  form: {
    submittedAt?: Date;
    site?: string;
    language?: string;
    formType?: string;
    landingPath?: string;
    pageUrl?: string;
  };
  tracking: {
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
    referer?: string;
    sessionId?: string;
  };
  technical: {
    ip?: string;
    userAgent?: string;
    browser?: string;
    device?: string;
    os?: string;
  };
  rawFields: Record<string, string>;
}

export interface MailParseContext {
  subject?: string;
  fromAddress?: string;
  textBody?: string;
  htmlBody?: string;
  receivedAt: Date;
}

export interface RawMailMessage {
  messageId: string;
  subject?: string;
  fromAddress?: string;
  receivedAt: Date;
  rawBody: string;
  textBody?: string;
  htmlBody?: string;
}
