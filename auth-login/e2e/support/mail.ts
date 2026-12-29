import { expect } from '@playwright/test';
import { mailTexts } from './texts';

/** Mailpit API. */
const MAIL = process.env.MAIL_URL ?? 'http://localhost:8025';

export const subjects = {
  verify: mailTexts.verification.subject,
  reset: mailTexts.passwordReset.subject,
  emailChange: mailTexts.emailChange.subject,
  emailChanged: mailTexts.emailChanged.subject,
} as const;

async function messagesTo(address: string): Promise<{ ID: string; Subject: string; Created: string }[]> {
  const response = await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${address}`)}`);
  const body = (await response.json()) as { messages?: { ID: string; Subject: string; Created: string }[] };
  return body.messages ?? [];
}

/** Waits until at least `count` messages with that subject have arrived and returns them. */
export async function expectEmail(address: string, subject: string, count = 1) {
  let found: { ID: string; Created: string }[] = [];
  await expect
    .poll(async () => (found = (await messagesTo(address)).filter((m) => m.Subject === subject)).length, {
      message: `${count} "${subject}" email(s) to ${address}`,
    })
    .toBeGreaterThanOrEqual(count);
  return found;
}

/** Path of the newest link sent with that subject, once at least `count` of those messages have arrived. */
export async function emailLink(address: string, subject: string, count = 1): Promise<string> {
  const found = await expectEmail(address, subject, count);
  // Mailpit does not promise an order
  found.sort((a, b) => Date.parse(b.Created) - Date.parse(a.Created));
  const message = (await (await fetch(`${MAIL}/api/v1/message/${found[0]!.ID}`)).json()) as { Text: string };
  const url = new URL(/https?:\/\/\S+token=[\w-]+/.exec(message.Text)![0]);
  return url.pathname + url.search;
}
