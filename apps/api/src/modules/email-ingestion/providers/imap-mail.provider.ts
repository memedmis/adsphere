import { Injectable, Logger } from '@nestjs/common';
import { ImapFlow } from 'imapflow';
import { EmailInboxConfigService } from '../services/email-inbox-config.service';
import { RawMailMessage } from '../types/parsed-form-lead.types';

@Injectable()
export class ImapMailProvider {
  private readonly logger = new Logger(ImapMailProvider.name);

  constructor(private readonly inboxConfig: EmailInboxConfigService) {}

  async fetchUnread(since?: Date): Promise<RawMailMessage[]> {
    const config = this.inboxConfig.getConfig();
    if (!this.inboxConfig.isImapConfigured()) {
      return [];
    }

    const client = new ImapFlow({
      host: config.imapHost!,
      port: config.imapPort,
      secure: config.imapSecure,
      auth: {
        user: config.imapUser!,
        pass: config.imapPass!,
      },
      logger: false,
    });

    const messages: RawMailMessage[] = [];

    try {
      await client.connect();
      const lock = await client.getMailboxLock(config.imapFolder);
      try {
        const searchCriteria = since ? { since } : { seen: false };
        for await (const message of client.fetch(searchCriteria, {
          uid: true,
          envelope: true,
          source: true,
          internalDate: true,
        })) {
          if (!message.source) continue;

          const rawBody = message.source.toString('utf8');
          const textBody = this.extractTextBody(rawBody);
          const htmlBody = this.extractHtmlBody(rawBody);
          const internalDate =
            message.internalDate instanceof Date
              ? message.internalDate
              : message.internalDate
                ? new Date(message.internalDate)
                : new Date();
          const messageId =
            message.envelope?.messageId?.trim() ||
            `uid-${message.uid}-${internalDate.getTime()}`;

          messages.push({
            messageId,
            subject: message.envelope?.subject,
            fromAddress: message.envelope?.from?.[0]?.address,
            receivedAt: internalDate,
            rawBody,
            textBody,
            htmlBody,
          });
        }
      } finally {
        lock.release();
      }
    } catch (error) {
      this.logger.error(
        'IMAP fetch failed',
        error instanceof Error ? error.message : error,
      );
      throw error;
    } finally {
      await client.logout().catch(() => undefined);
    }

    return messages;
  }

  private extractTextBody(raw: string): string | undefined {
    const match = raw.match(/Content-Type: text\/plain;[\s\S]*?\r?\n\r?\n([\s\S]*?)(?:\r?\n--|$)/i);
    return match?.[1]?.trim() || undefined;
  }

  private extractHtmlBody(raw: string): string | undefined {
    const match = raw.match(/Content-Type: text\/html;[\s\S]*?\r?\n\r?\n([\s\S]*?)(?:\r?\n--|$)/i);
    return match?.[1]?.trim() || undefined;
  }
}
