import { describe, expect, it } from 'vitest';
import { oauthErrorMessage } from './oauth-errors';
import { texts } from '@/shared/content/texts';

describe('oauthErrorMessage', () => {
  it.each([
    ['google_link_requires_password', texts.google.errors.google_link_requires_password],
    ['google_rate_limited', texts.google.errors.google_rate_limited],
  ])('explains %s', (code, message) => {
    expect(oauthErrorMessage(code)).toBe(message);
  });

  it('says nothing without an error, and nothing specific about an unknown one', () => {
    expect(oauthErrorMessage(null)).toBeUndefined();
    expect(oauthErrorMessage('toString')).toBe(texts.google.unknownError);
  });
});
