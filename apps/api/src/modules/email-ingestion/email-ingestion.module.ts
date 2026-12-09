import { Module } from '@nestjs/common';
import { EmailIngestionController } from './email-ingestion.controller';
import { EmailIngestionService } from './services/email-ingestion.service';
import { EmailInboxConfigService } from './services/email-inbox-config.service';
import { FormLeadNormalizerService } from './services/form-lead-normalizer.service';
import { EmailMessageRepository } from './repositories/email-message.repository';
import { FormEmailParserRegistry } from './parsers/form-email-parser.registry';
import { ElementorFormParser } from './parsers/elementor-form.parser';
import { GenericFormParser } from './parsers/generic-form.parser';
import { ImapMailProvider } from './providers/imap-mail.provider';
import { EmailInboxPollService } from './email-inbox-poll.service';
import { EventsModule } from '../events/events.module';
import { CommonModule } from '../common/common.module';

@Module({
  imports: [EventsModule, CommonModule],
  controllers: [EmailIngestionController],
  providers: [
    EmailIngestionService,
    EmailInboxConfigService,
    FormLeadNormalizerService,
    EmailMessageRepository,
    FormEmailParserRegistry,
    ElementorFormParser,
    GenericFormParser,
    ImapMailProvider,
    EmailInboxPollService,
  ],
  exports: [EmailIngestionService, EmailInboxConfigService],
})
export class EmailIngestionModule {}
