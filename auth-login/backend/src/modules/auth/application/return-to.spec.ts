import { describe, expect, it } from 'vitest';
import { RETURN_TO_MAX_BYTES, safeReturnTo } from './return-to.js';

describe('safeReturnTo', () => {
  it.each(['/', '/admin', '/settings?tab=profile#name', '/search?q=https://evil.com'])('keeps %s', (value) => {
    expect(safeReturnTo(value)).toBe(value);
  });

  it.each([
    'https://evil.com',
    '//evil.com',
    '/\\evil.com',
    '\\\\evil.com',
    'evil.com',
    'javascript:alert(1)',
    ' /admin',
    '/\t/evil.com',
    '/\r\nSet-Cookie: a=b',
    '',
    `/${'a'.repeat(RETURN_TO_MAX_BYTES)}`,
    undefined,
    ['/admin', '//evil.com'],
    { path: '/admin' },
  ])('turns %j into /', (value) => {
    expect(safeReturnTo(value)).toBe('/');
  });
});
