import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'crypto';
import { EnterpriseCacheService } from '@/infrastructure/cache/enterprise-cache.service';
import { EventsService } from '@/modules/events/events.service';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { EmailMessageRepository } from '../repositories/email-message.repository';
import { FormEmailParserRegistry } from '../parsers/form-email-parser.registry';
import { FormLeadNormalizerService } from './form-lead-normalizer.service';
import { EmailInboxConfigService } from './email-inbox-config.service';
import { ImapMailProvider } from '../providers/imap-mail.provider';
import { RawMailMessage } from '../types/parsed-form-lead.types';

@Injectable()
export class EmailIngestionService {
  private readonly logger = new Logger(EmailIngestionService.name);
  private pollRunning = false;

  constructor(
    private readonly organizationAccess: OrganizationAccessService,
    private readonly emailMessageRepository: EmailMessageRepository,
    private readonly parserRegistry: FormEmailParserRegistry,
    private readonly formLeadNormalizer: FormLeadNormalizerService,
    private readonly eventsService: EventsService,
    private readonly inboxConfig: EmailInboxConfigService,
    private readonly imapMailProvider: ImapMailProvider,
    private readonly cacheService: EnterpriseCacheService,
  ) {}

  getSetup(organizationId: string, userId: string) {
    void organizationId;
    void userId;
    return {
      ...this.inboxConfig.getSetupInfo(),
      parsers: this.parserRegistry.listParsers(),
    };
  }

  async listRecent(organizationId: string, userId: string, limit = 20) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const [items, stats] = await Promise.all([
      this.emailMessageRepository.listRecent(organizationId, limit),
      this.emailMessageRepository.stats(organizationId),
    ]);
    return { items, stats };
  }

  async ingestRawMail(
    organizationId: string,
    userId: string | undefined,
    mail: RawMailMessage,
    parserId?: string,
  ) {
    if (userId) {
      await this.organizationAccess.verifyAccess(organizationId, userId);
    }
    return this.processRawMail(organizationId, mail, parserId);
  }

  async syncInbox(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);

    if (!this.inboxConfig.isImapConfigured()) {
      return {
        fetched: 0,
        processed: 0,
        skipped: 0,
        failed: 0,
        message: 'IMAP yapılandırması eksik. EMAIL_IMAP_* .env değerlerini doldurun.',
      };
    }

    const config = this.inboxConfig.getConfig();
    if (config.organizationId && config.organizationId !== organizationId) {
      return {
        fetched: 0,
        processed: 0,
        skipped: 0,
        failed: 0,
        message: 'Bu organization için inbox tanımlı değil.',
      };
    }

    const since = new Date();
    since.setDate(since.getDate() - (config.sinceDays ?? 7));

    const messages = await this.imapMailProvider.fetchUnread(since);
    let processed = 0;
    let skipped = 0;
    let failed = 0;

    for (const message of messages) {
      try {
        const result = await this.processRawMail(organizationId, message, config.defaultParser);
        if (result.status === 'duplicate' || result.status === 'skipped') skipped += 1;
        else processed += 1;
      } catch (error) {
        failed += 1;
        this.logger.error(
          `Email process failed messageId=${message.messageId}`,
          error instanceof Error ? error.message : error,
        );
      }
    }

    if (processed > 0) {
      await this.cacheService.invalidateOrganization(organizationId);
    }

    return {
      fetched: messages.length,
      processed,
      skipped,
      failed,
    };
  }

  async pollConfiguredInbox() {
    if (this.pollRunning) return { skipped: true, reason: 'already_running' };
    if (!this.inboxConfig.isImapConfigured()) {
      return { skipped: true, reason: 'imap_not_configured' };
    }

    const organizationId = this.inboxConfig.getConfig().organizationId;
    if (!organizationId) return { skipped: true, reason: 'missing_organization_id' };

    this.pollRunning = true;
    try {
      return await this.syncInbox(organizationId, 'system');
    } catch (error) {
      this.logger.error(
        'Scheduled email inbox poll failed',
        error instanceof Error ? error.message : error,
      );
      throw error;
    } finally {
      this.pollRunning = false;
    }
  }

  private async processRawMail(
    organizationId: string,
    mail: RawMailMessage,
    preferredParserId?: string,
  ) {
    const messageId = mail.messageId?.trim() || this.fallbackMessageId(mail);

    const existing = await this.emailMessageRepository.findByMessageId(organizationId, messageId);
    if (existing) {
      if (existing.parseStatus === 'PARSED') {
        return {
          status: 'duplicate' as const,
          emailMessageId: existing.id,
          personId: existing.personId,
          marketingEventId: existing.marketingEventId,
        };
      }
    }

    const record =
      existing ??
      (await this.emailMessageRepository.createPending(organizationId, {
        ...mail,
        messageId,
      }));

    const parser = this.parserRegistry.resolve(
      {
        subject: mail.subject,
        fromAddress: mail.fromAddress,
        textBody: mail.textBody,
        htmlBody: mail.htmlBody,
        receivedAt: mail.receivedAt,
      },
      preferredParserId,
    );

    if (!parser) {
      await this.emailMessageRepository.markFailed(record.id, 'Uygun form parser bulunamadı');
      return { status: 'skipped' as const, emailMessageId: record.id };
    }

    const parsed = parser.parse({
      subject: mail.subject,
      fromAddress: mail.fromAddress,
      textBody: mail.textBody,
      htmlBody: mail.htmlBody,
      receivedAt: mail.receivedAt,
    });

    if (!parsed?.person.phone && !parsed?.person.email) {
      await this.emailMessageRepository.markFailed(
        record.id,
        'Parse sonucunda telefon veya email bulunamadı',
      );
      return { status: 'failed' as const, emailMessageId: record.id };
    }

    const ingestDto = this.formLeadNormalizer.toIngestEvent(parsed, record.id, parser.id);
    const leadResult = await this.eventsService.processLeadEvent(organizationId, ingestDto);

    await this.emailMessageRepository.markParsed(record.id, {
      parserId: parser.id,
      parsedPayload: parsed as unknown as Record<string, unknown>,
      personId: leadResult.personId,
      marketingEventId: leadResult.eventId,
    });

    return {
      status: 'parsed' as const,
      emailMessageId: record.id,
      parserId: parser.id,
      personId: leadResult.personId,
      marketingEventId: leadResult.eventId,
      touchpointId: leadResult.touchpointId,
      matchConfidence: leadResult.matchConfidence,
    };
  }

  private fallbackMessageId(mail: RawMailMessage) {
    return createHash('sha256')
      .update(`${mail.subject ?? ''}|${mail.fromAddress ?? ''}|${mail.rawBody.slice(0, 2000)}`)
      .digest('hex');
  }
}
