import { MailParseContext, ParsedFormLead } from '../types/parsed-form-lead.types';

export interface FormEmailParser {
  readonly id: string;
  readonly label: string;
  detect(ctx: MailParseContext): number;
  parse(ctx: MailParseContext): ParsedFormLead | null;
}
