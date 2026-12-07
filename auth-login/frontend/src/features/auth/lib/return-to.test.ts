import { describe, expect, it } from 'vitest';
import { paths } from '@/app/routes';
import { safeReturnTo } from './return-to';

describe('safeReturnTo', () => {
  it.each(['/', '/admin', '/admin?tab=1#top'])('keeps the local path %j', (value) => {
    expect(safeReturnTo(value)).toBe(value);
  });

  it.each([
    null,
    '',
    'admin',
    'https://evil.com',
    '//evil.com',
    '/\\evil.com',
    '/\t/evil.com',
    '/\n/evil.com',
    '/.//evil.com',
    '/a/..//evil.com',
    'javascript:alert(1)',
    '/login',
    '/login?returnTo=/admin',
  ])('replaces %j with the home page', (value) => {
    expect(safeReturnTo(value)).toBe(paths.home);
  });
});
