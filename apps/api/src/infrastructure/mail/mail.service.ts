import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: Transporter | null = null;

  constructor(private readonly configService: ConfigService) {
    const host = this.configService.get<string>('SMTP_HOST');
    const user = this.configService.get<string>('SMTP_USER');

    if (host && user) {
      this.transporter = nodemailer.createTransport({
        host,
        port: this.configService.get<number>('SMTP_PORT', 587),
        secure: false,
        auth: {
          user,
          pass: this.configService.get<string>('SMTP_PASS'),
        },
      });
    }
  }

  async sendPasswordResetEmail(to: string, resetUrl: string): Promise<void> {
    const from = this.configService.get<string>('SMTP_FROM', 'noreply@adsphere.io');
    const subject = 'AdSphere - Password Reset';
    const html = `
      <h2>Password Reset Request</h2>
      <p>Click the link below to reset your password. This link expires in 1 hour.</p>
      <p><a href="${resetUrl}">${resetUrl}</a></p>
      <p>If you did not request this, ignore this email.</p>
    `;

    if (!this.transporter) {
      this.logger.warn(`SMTP not configured. Password reset URL for ${to}: ${resetUrl}`);
      return;
    }

    await this.transporter.sendMail({ from, to, subject, html });
    this.logger.log(`Password reset email sent to ${to}`);
  }
}
