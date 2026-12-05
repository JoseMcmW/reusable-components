import { createHash, randomBytes } from 'node:crypto';

/** Opaque 32 byte secret, safe for cookies and URLs. */
export const randomToken = (): string => randomBytes(32).toString('base64url');

/** Only this digest of a secret is stored. */
export const sha256Hex = (value: string): string => createHash('sha256').update(value).digest('hex');
