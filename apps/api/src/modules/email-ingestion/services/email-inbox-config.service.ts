import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface EmailInboxConfig {
  enabled: boolean;
  organizationId?: string;
  imapHost?: string;
  imapPort: number;
  imapSecure: boolean;
  imapUser?: string;
  imapPass?: string;
  imapFolder: string;
  defaultParser: string;
  pollMinutes: number;
  sinceDays: number;
}

@Injectable()
export class EmailInboxConfigService {
  constructor(private readonly configService: ConfigService) {}

  getConfig(): EmailInboxConfig {
    const enabled = this.configService.get<string>('EMAIL_INBOX_ENABLED') === 'true';
    const imapUser = this.configService.get<string>('EMAIL_IMAP_USER');
    const imapPass = this.configService.get<string>('EMAIL_IMAP_PASS');
    const imapHost = this.configService.get<string>('EMAIL_IMAP_HOST');

    return {
      enabled,
      organizationId: this.configService.get<string>('EMAIL_INBOX_ORGANIZATION_ID')?.trim() || undefined,
      imapHost,
      imapPort: Number(this.configService.get<string>('EMAIL_IMAP_PORT') ?? 993),
      imapSecure: this.configService.get<string>('EMAIL_IMAP_SECURE') !== 'false',
      imapUser,
      imapPass,
      imapFolder: this.configService.get<string>('EMAIL_IMAP_FOLDER') ?? 'INBOX',
      defaultParser: this.configService.get<string>('EMAIL_INBOX_DEFAULT_PARSER') ?? 'elementor',
      pollMinutes: Number(this.configService.get<string>('EMAIL_INBOX_POLL_MINUTES') ?? 5),
      sinceDays: Number(this.configService.get<string>('EMAIL_INBOX_SINCE_DAYS') ?? 7),
    };
  }

  isImapConfigured(): boolean {
    const config = this.getConfig();
    return Boolean(
      config.enabled &&
        config.organizationId &&
        config.imapHost &&
        config.imapUser &&
        config.imapPass &&
        !config.imapHost.startsWith('YOUR_'),
    );
  }

  getSetupInfo() {
    const config = this.getConfig();
    return {
      enabled: config.enabled,
      imapConfigured: this.isImapConfigured(),
      organizationId: config.organizationId,
      imapHost: config.imapHost,
      imapPort: config.imapPort,
      imapSecure: config.imapSecure,
      imapFolder: config.imapFolder,
      imapUser: config.imapUser ? this.mask(config.imapUser) : undefined,
      hasPassword: Boolean(config.imapPass && !config.imapPass.startsWith('YOUR_')),
      defaultParser: config.defaultParser,
      pollMinutes: config.pollMinutes,
      sinceDays: config.sinceDays,
      hint:
        'Webmail IMAP: genelde host mail.domain.com, port 993, SSL açık. .env: EMAIL_INBOX_ENABLED=true + EMAIL_IMAP_* + EMAIL_INBOX_ORGANIZATION_ID',
    };
  }

  private mask(value: string) {
    if (value.length <= 4) return '****';
    return `${value.slice(0, 2)}***${value.slice(-2)}`;
  }
}
