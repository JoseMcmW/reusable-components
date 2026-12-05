import { csrfResponseSchema } from '@auth-login/contract';
import axios, { isAxiosError, type InternalAxiosRequestConfig } from 'axios';
import { toApiError } from './api-error';

declare module 'axios' {
  interface InternalAxiosRequestConfig {
    /** Token request used by this attempt. */
    csrf?: Promise<string>;
    csrfRetried?: boolean;
  }
}

const CSRF_HEADER = 'X-CSRF-Token';
const SAFE_METHODS = new Set(['get', 'head', 'options']);

/** The only HTTP client of the application. Same origin: the API lives under /api. */
export const http = axios.create({ baseURL: '/api', timeout: 15_000 });

let csrfToken: Promise<string> | undefined;

function getCsrfToken(): Promise<string> {
  if (!csrfToken) {
    const request = http.get('/auth/csrf').then(({ data }) => csrfResponseSchema.parse(data).csrfToken);
    csrfToken = request;
    // A failed request must not be cached
    request.catch(() => resetCsrfToken(request));
  }
  return csrfToken;
}

/**
 * Forgets the token. Needed whenever the session changes, because the token is bound to it.
 * With an argument, only if that token is still the current one.
 */
export function resetCsrfToken(stale?: Promise<string>): void {
  if (!stale || stale === csrfToken) csrfToken = undefined;
}

const changesState = (config: InternalAxiosRequestConfig) =>
  !SAFE_METHODS.has((config.method ?? 'get').toLowerCase());

http.interceptors.request.use(async (config) => {
  if (changesState(config)) {
    config.csrf = getCsrfToken();
    config.headers.set(CSRF_HEADER, await config.csrf);
  }
  return config;
});

http.interceptors.response.use(undefined, async (error: unknown) => {
  const apiError = toApiError(error);
  const config = isAxiosError(error) ? error.config : undefined;

  if (apiError.code === 'CSRF_INVALID' && config && changesState(config) && !config.csrfRetried) {
    config.csrfRetried = true;
    resetCsrfToken(config.csrf);
    return http(config);
  }

  throw apiError;
});
