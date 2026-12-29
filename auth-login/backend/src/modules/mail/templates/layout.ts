import type { MailMessage } from '../application/mail.port.js';
import { mailTexts } from './texts.js';

export type Content = Omit<MailMessage, 'to'>;

interface Link {
  label: string;
  url: string;
}

export interface EmailParts {
  /** Also the title of the message. */
  subject: string;
  intro: string;
  action: Link;
  /** A second, quieter link under the button. */
  secondary?: Link;
  outro: string;
}

// The colors of frontend/src/index.css: email clients have no CSS variables. Change them together
const LIGHT = { page: '#f3f4f7', card: '#ffffff', border: '#d9dce5', text: '#171a23', muted: '#51586b', primary: '#8a5200', onPrimary: '#ffffff' };
const DARK: typeof LIGHT = { page: '#0f1117', card: '#171a23', border: '#2b3040', text: '#eef0f5', muted: '#9aa1b2', primary: '#f2a93b', onPrimary: '#1a1206' };

const FONT = "font-family:'Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,Helvetica,Arial,sans-serif;";

/** Clients that support it follow the theme of the system; the rest keep the inline (light) colors. */
const DARK_STYLES = `:root{color-scheme:light dark;supported-color-schemes:light dark}
@media (prefers-color-scheme:dark){
.d-page{background-color:${DARK.page}!important}
.d-card{background-color:${DARK.card}!important;border-color:${DARK.border}!important}
.d-text{color:${DARK.text}!important}
.d-muted{color:${DARK.muted}!important}
.d-link{color:${DARK.primary}!important}
.d-button{background-color:${DARK.primary}!important;color:${DARK.onPrimary}!important}
}`;

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

const paragraph = (content: string, size = 16) =>
  `<p class="d-muted" style="${FONT}margin:20px 0 0;font-size:${size}px;line-height:${size + 9}px;color:${LIGHT.muted};word-break:break-word;">${content}</p>`;

const anchor = (url: string, label: string) =>
  `<a class="d-link" href="${escapeHtml(url)}" style="color:${LIGHT.primary};word-break:break-all;">${escapeHtml(label)}</a>`;

function plainText({ subject, intro, action, secondary, outro }: EmailParts): string {
  const lines = [mailTexts.common.brand, subject, intro, `${action.label}: ${action.url}`];
  if (secondary) lines.push(`${secondary.label}: ${secondary.url}`);
  return `${[...lines, outro].join('\n\n')}\n`;
}

function html({ subject, intro, action, secondary, outro }: EmailParts): string {
  const { brand, fallback } = mailTexts.common;

  // Tables and inline styles: Outlook for Windows ignores most of CSS
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${escapeHtml(subject)}</title>
<style>${DARK_STYLES}</style>
</head>
<body class="d-page" style="margin:0;padding:0;background-color:${LIGHT.page};">
<table role="presentation" class="d-page" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${LIGHT.page}" style="background-color:${LIGHT.page};">
<tr><td align="center" style="padding:32px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:520px;">
<tr><td style="padding:0 4px 20px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td class="d-button" aria-hidden="true" align="center" width="36" height="36" bgcolor="${LIGHT.primary}" style="width:36px;height:36px;background-color:${LIGHT.primary};border-radius:10px;color:${LIGHT.onPrimary};font-size:18px;line-height:36px;">&#9670;</td>
<td class="d-text" style="${FONT}padding-left:12px;font-size:19px;line-height:24px;font-weight:700;color:${LIGHT.text};">${escapeHtml(brand)}</td>
</tr></table>
</td></tr>
<tr><td class="d-card" bgcolor="${LIGHT.card}" style="background-color:${LIGHT.card};border:1px solid ${LIGHT.border};border-radius:16px;padding:32px 24px;">
<h1 class="d-text" style="${FONT}margin:0;font-size:24px;line-height:32px;color:${LIGHT.text};">${escapeHtml(subject)}</h1>
${paragraph(escapeHtml(intro))}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px;"><tr>
<td class="d-button" bgcolor="${LIGHT.primary}" style="background-color:${LIGHT.primary};border-radius:12px;">
<a class="d-button" href="${escapeHtml(action.url)}" style="${FONT}display:inline-block;padding:13px 24px;border-radius:12px;font-size:16px;line-height:22px;font-weight:700;color:${LIGHT.onPrimary};text-decoration:none;">${escapeHtml(action.label)}</a>
</td></tr></table>
${secondary ? paragraph(anchor(secondary.url, secondary.label), 15) : ''}
${paragraph(escapeHtml(outro), 14)}
${paragraph(`${escapeHtml(fallback)}<br>${anchor(action.url, action.url)}`, 13)}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

/** Layout of every email of the app, in HTML and plain text. It loads nothing from other servers. */
export function layout(parts: EmailParts): Content {
  return { subject: parts.subject, text: plainText(parts), html: html(parts) };
}
