import { describe, expect, it } from 'vitest';
import {
  alreadyRegisteredEmail,
  emailChangedEmail,
  emailChangeEmail,
  googleClaimedEmail,
  googleLinkedEmail,
  passwordChangedEmail,
  passwordResetEmail,
  verificationEmail,
} from './auth-emails.js';
import { layout } from './layout.js';
import { mailTexts } from './texts.js';

const url = 'https://app.test/link?token=abc-123';
const recoveryUrl = 'https://app.test/forgot-password';
const { brand, fallback } = mailTexts.common;
/** As a client shows it: an application may name its brand "Tom & Jerry's". */
const decode = (html: string) => html.replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)));

describe('account emails', () => {
  it.each([
    ['verification', verificationEmail(url), mailTexts.verification],
    ['password reset', passwordResetEmail(url), mailTexts.passwordReset],
    ['already registered', alreadyRegisteredEmail(url, recoveryUrl), mailTexts.alreadyRegistered],
    ['password changed', passwordChangedEmail(url), mailTexts.passwordChanged],
    ['Google linked', googleLinkedEmail(url), mailTexts.googleLinked],
    ['Google claimed', googleClaimedEmail(url), mailTexts.googleClaimed],
    ['email change', emailChangeEmail(url), mailTexts.emailChange],
    ['email changed', emailChangedEmail('new@app.test', url), mailTexts.emailChanged],
  ])('%s: shares the layout, with a plain text version and nothing remote', (_name, email, texts) => {
    expect(email.subject).toBe(texts.subject);
    const shown = decode(email.html);
    expect(shown).toContain(`>${brand}</td>`);
    expect(shown).toContain(`>${texts.subject}</h1>`);
    expect(shown).toContain(fallback);
    // The button and the link to copy
    expect(email.html.split(`href="${url}"`)).toHaveLength(3);
    expect(shown).toContain(`>${texts.action}</a>`);
    expect(email.html).not.toMatch(/src=|url\(|<link|@import|undefined/);

    for (const part of [brand, texts.subject, `${texts.action}: ${url}`, texts.outro]) expect(email.text).toContain(part);
    expect(email.text).not.toMatch(/<|undefined/);
  });

  it('offers to recover the password to who already has an account', () => {
    const email = alreadyRegisteredEmail(url, recoveryUrl);

    expect(email.html).toContain(`href="${recoveryUrl}"`);
    expect(email.text).toContain(`${mailTexts.alreadyRegistered.recovery}: ${recoveryUrl}\n`);
  });

  it('tells the previous address which one replaced it', () => {
    const email = emailChangedEmail('new@app.test', url);

    expect(email.text).toContain(mailTexts.emailChanged.intro('new@app.test'));
    expect(decode(email.html)).toContain('new@app.test');
  });

  it('escapes everything it puts in the HTML', () => {
    const hostile = (name: string) => `<${name}>"'&`;
    const { html, text } = layout({
      subject: hostile('subject'),
      intro: hostile('intro'),
      action: { label: hostile('label'), url: hostile('url') },
      secondary: { label: hostile('second'), url: hostile('other') },
      outro: hostile('outro'),
    });

    for (const name of ['subject', 'intro', 'label', 'url', 'second', 'other', 'outro']) {
      expect(html).not.toContain(`<${name}>`);
      expect(html).toContain(`&#60;${name}&#62;&#34;&#39;&#38;`);
      expect(text).toContain(hostile(name));
    }
  });
});
