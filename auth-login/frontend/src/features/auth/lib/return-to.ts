import { paths } from '@/app/routes';

/**
 * Accepts only paths of this application, to avoid open redirects. Anything else,
 * including the login page itself, becomes the home page.
 */
export function safeReturnTo(value: string | null): string {
  // URL parsers rewrite backslashes and drop some control characters
  if (!value?.startsWith('/') || /[\\\p{Cc}]/u.test(value)) return paths.home;

  const url = new URL(value, window.location.origin);
  const isForeign = url.origin !== window.location.origin || url.pathname.startsWith('//');
  if (isForeign || url.pathname === paths.login) return paths.home;

  return url.pathname + url.search + url.hash;
}

export const loginPath = (returnTo: string) => `${paths.login}?${new URLSearchParams({ returnTo })}`;
