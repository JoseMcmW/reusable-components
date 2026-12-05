import type { MailMessage } from '../../src/modules/mail/application/mail.port.js';

export class FakeMail {
  readonly sent: MailMessage[] = [];
  failing = false;

  async send(message: MailMessage): Promise<void> {
    if (this.failing) throw new Error(`could not deliver to ${message.to}`);
    this.sent.push(message);
  }

  to(email: string): MailMessage[] {
    return this.sent.filter((message) => message.to === email);
  }

  /** Token of the link in the latest message sent to this address. */
  token(email: string): string {
    const token = /\?token=([\w-]+)/.exec(this.to(email).at(-1)?.text ?? '')?.[1];
    if (!token) throw new Error('no message with a token');
    return token;
  }
}
