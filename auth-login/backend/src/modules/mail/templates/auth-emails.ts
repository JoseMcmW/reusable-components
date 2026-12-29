import type { MailMessage } from '../application/mail.port.js';
import { mailTexts } from './texts.js';

/** Layout of the account emails; their texts are in texts.ts. */
type Content = Omit<MailMessage, 'to'>;

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

function layout(subject: string, intro: string, action: { label: string; url: string }, outro: string): Content {
  return {
    subject,
    text: `${intro}\n\n${action.label}: ${action.url}\n\n${outro}\n`,
    html: [
      `<p>${escapeHtml(intro)}</p>`,
      `<p><a href="${escapeHtml(action.url)}">${escapeHtml(action.label)}</a></p>`,
      `<p>${escapeHtml(outro)}</p>`,
    ].join(''),
  };
}

export const verificationEmail = (url: string): Content => {
  const { subject, intro, action, outro } = mailTexts.verification;
  return layout(subject, intro, { label: action, url }, outro);
};

export const passwordResetEmail = (url: string): Content => {
  const { subject, intro, action, outro } = mailTexts.passwordReset;
  return layout(subject, intro, { label: action, url }, outro);
};

export const alreadyRegisteredEmail = (loginUrl: string, recoveryUrl: string): Content => {
  const { subject, intro, action, outro } = mailTexts.alreadyRegistered;
  return layout(subject, intro(recoveryUrl), { label: action, url: loginUrl }, outro);
};

export const passwordChangedEmail = (url: string): Content => {
  const { subject, intro, action, outro } = mailTexts.passwordChanged;
  return layout(subject, intro, { label: action, url }, outro);
};

export const googleLinkedEmail = (url: string): Content => {
  const { subject, intro, action, outro } = mailTexts.googleLinked;
  return layout(subject, intro, { label: action, url }, outro);
};

export const googleClaimedEmail = (url: string): Content => {
  const { subject, intro, action, outro } = mailTexts.googleClaimed;
  return layout(subject, intro, { label: action, url }, outro);
};
