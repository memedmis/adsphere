import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { EmailIngestionService } from './services/email-ingestion.service';
import { EmailInboxConfigService } from './services/email-inbox-config.service';

@Injectable()
export class EmailInboxPollService {
  private readonly logger = new Logger(EmailInboxPollService.name);

  constructor(
    private readonly emailIngestionService: EmailIngestionService,
    private readonly inboxConfig: EmailInboxConfigService,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async pollInbox() {
    if (!this.inboxConfig.isImapConfigured()) return;

    const result = await this.emailIngestionService.pollConfiguredInbox();
    if (result !== undefined) {
      this.logger.debug('Email inbox poll completed');
    }
  }
}
