import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../../config/env.schema.js';
import {
  alreadyRegisteredEmail,
  emailChangedEmail,
  emailChangeEmail,
  googleClaimedEmail,
  googleLinkedEmail,
  passwordChangedEmail,
  passwordResetEmail,
  verificationEmail,
} from '../templates/auth-emails.js';
import { MailPort } from './mail.port.js';

/** Account emails. Links point to the frontend, which posts the token: mail scanners cannot consume it. */
@Injectable()
export class AuthMailer {
  private readonly appUrl: string;

  constructor(
    private readonly mail: MailPort,
    config: ConfigService<Env, true>,
  ) {
    this.appUrl = config.get('APP_URL', { infer: true });
  }

  sendVerification(to: string, token: string): Promise<void> {
    return this.mail.send({ to, ...verificationEmail(this.link('/verify-email', token)) });
  }

  sendPasswordReset(to: string, token: string): Promise<void> {
    return this.mail.send({ to, ...passwordResetEmail(this.link('/reset-password', token)) });
  }

  /** To the NEW address: the link proves that its owner agrees. */
  sendEmailChange(to: string, token: string): Promise<void> {
    return this.mail.send({ to, ...emailChangeEmail(this.link('/confirm-email-change', token)) });
  }

  /** To the PREVIOUS address, once the change is done. */
  sendEmailChanged(to: string, newEmail: string): Promise<void> {
    return this.mail.send({ to, ...emailChangedEmail(newEmail, this.link('/login')) });
  }

  sendAlreadyRegistered(to: string): Promise<void> {
    return this.mail.send({ to, ...alreadyRegisteredEmail(this.link('/login'), this.link('/forgot-password')) });
  }

  sendPasswordChanged(to: string): Promise<void> {
    return this.mail.send({ to, ...passwordChangedEmail(this.link('/forgot-password')) });
  }

  sendGoogleLinked(to: string): Promise<void> {
    return this.mail.send({ to, ...googleLinkedEmail(this.link('/login')) });
  }

  /** The account was unverified: its password stopped working. */
  sendGoogleClaimed(to: string): Promise<void> {
    return this.mail.send({ to, ...googleClaimedEmail(this.link('/forgot-password')) });
  }

  private link(path: string, token?: string): string {
    return `${this.appUrl}${path}${token ? `?token=${encodeURIComponent(token)}` : ''}`;
  }
}
