import { type Content, layout } from './layout.js';
import { mailTexts } from './texts.js';

/** The account emails: their texts are in texts.ts and their design in layout.ts. */

type Texts = { subject: string; intro: string; action: string; outro: string };

const email = ({ subject, intro, action, outro }: Texts, url: string): Content =>
  layout({ subject, intro, action: { label: action, url }, outro });

export const verificationEmail = (url: string): Content => email(mailTexts.verification, url);

export const passwordResetEmail = (url: string): Content => email(mailTexts.passwordReset, url);

export const alreadyRegisteredEmail = (loginUrl: string, recoveryUrl: string): Content => {
  const { subject, intro, action, recovery, outro } = mailTexts.alreadyRegistered;
  return layout({
    subject,
    intro,
    action: { label: action, url: loginUrl },
    secondary: { label: recovery, url: recoveryUrl },
    outro,
  });
};

export const emailChangeEmail = (url: string): Content => email(mailTexts.emailChange, url);

export const emailChangedEmail = (newEmail: string, loginUrl: string): Content => {
  const { intro, ...texts } = mailTexts.emailChanged;
  return email({ ...texts, intro: intro(newEmail) }, loginUrl);
};

export const passwordChangedEmail = (url: string): Content => email(mailTexts.passwordChanged, url);

export const googleLinkedEmail = (url: string): Content => email(mailTexts.googleLinked, url);

export const googleClaimedEmail = (url: string): Content => email(mailTexts.googleClaimed, url);
