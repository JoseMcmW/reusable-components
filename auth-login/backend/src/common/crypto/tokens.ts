import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/** Opaque 32 byte secret, safe for cookies and URLs. */
export const randomToken = (): string => randomBytes(32).toString('base64url');

/** Only this digest of a secret is stored. */
export const sha256Hex = (value: string): string => createHash('sha256').update(value).digest('hex');

/** The form PKCE uses for its S256 challenge. */
export const sha256Base64Url = (value: string): string => createHash('sha256').update(value).digest('base64url');

export const hmacBase64Url = (secret: string, value: string): string =>
  createHmac('sha256', secret).update(value).digest('base64url');

/** Comparison in constant time, for signatures. */
export const safeEquals = (a: string, b: string): boolean => {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
};
