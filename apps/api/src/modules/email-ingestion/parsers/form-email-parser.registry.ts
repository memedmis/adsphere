import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ElementorFormParser } from './elementor-form.parser';
import { GenericFormParser } from './generic-form.parser';
import { FormEmailParser } from './form-email-parser.interface';
import { MailParseContext } from '../types/parsed-form-lead.types';

@Injectable()
export class FormEmailParserRegistry {
  private readonly parsers: FormEmailParser[];

  constructor(
    elementorFormParser: ElementorFormParser,
    genericFormParser: GenericFormParser,
  ) {
    this.parsers = [elementorFormParser, genericFormParser];
  }

  resolve(ctx: MailParseContext, preferredParserId?: string): FormEmailParser | null {
    if (preferredParserId) {
      const preferred = this.parsers.find((parser) => parser.id === preferredParserId);
      if (preferred && preferred.detect(ctx) > 0) return preferred;
    }

    let best: FormEmailParser | null = null;
    let bestScore = 0;

    for (const parser of this.parsers) {
      const score = parser.detect(ctx);
      if (score > bestScore) {
        best = parser;
        bestScore = score;
      }
    }

    return bestScore >= 20 ? best : null;
  }

  listParsers() {
    return this.parsers.map((parser) => ({ id: parser.id, label: parser.label }));
  }
}
