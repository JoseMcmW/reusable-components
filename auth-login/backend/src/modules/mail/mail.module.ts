import { Module } from '@nestjs/common';
import { AuthMailer } from './application/auth-mailer.js';
import { MailPort } from './application/mail.port.js';
import { SmtpMailAdapter } from './data/smtp-mail.adapter.js';

@Module({
  providers: [{ provide: MailPort, useClass: SmtpMailAdapter }, AuthMailer],
  exports: [AuthMailer],
})
export class MailModule {}
