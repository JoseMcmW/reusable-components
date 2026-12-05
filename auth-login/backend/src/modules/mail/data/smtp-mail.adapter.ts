import { Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport } from 'nodemailer';
import type { Env } from '../../../config/env.schema.js';
import { type MailMessage, MailPort } from '../application/mail.port.js';

const TIMEOUT_MS = 10_000;

@Injectable()
export class SmtpMailAdapter extends MailPort implements OnApplicationShutdown {
  private readonly transport;
  private readonly from: string;

  constructor(config: ConfigService<Env, true>) {
    super();
    const secure = config.get('SMTP_SECURE', { infer: true });
    const user = config.get('SMTP_USER', { infer: true });
    this.from = config.get('MAIL_FROM', { infer: true });
    this.transport = createTransport({
      host: config.get('SMTP_HOST', { infer: true }),
      port: config.get('SMTP_PORT', { infer: true }),
      secure,
      // Credentials never travel in clear text: without implicit TLS, STARTTLS becomes mandatory
      requireTLS: Boolean(user) && !secure,
      auth: user ? { user, pass: config.get('SMTP_PASS', { infer: true }) ?? '' } : undefined,
      connectionTimeout: TIMEOUT_MS,
      greetingTimeout: TIMEOUT_MS,
      socketTimeout: TIMEOUT_MS,
    });
  }

  async send(message: MailMessage): Promise<void> {
    await this.transport.sendMail({ from: this.from, ...message });
  }

  onApplicationShutdown(): void {
    this.transport.close();
  }
}
