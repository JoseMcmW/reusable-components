import { randomInt } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request, { type Response } from 'supertest';

export const randomIp = () => `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;

export const setCookies = (response: Response): string[] =>
  (response.headers['set-cookie'] as unknown as string[] | undefined) ?? [];

/**
 * A browser-like caller: keeps cookies and has its own address (needs TRUST_PROXY=1), so that the rate
 * limits of one test do not affect another. Secure cookies are kept too, although the tests use http.
 */
export class Client {
  readonly cookies = new Map<string, string>();

  constructor(
    private readonly app: NestExpressApplication,
    public ip = randomIp(),
  ) {}

  async get(path: string, headers: Record<string, string> = {}): Promise<Response> {
    return this.keep(await request(this.app.getHttpServer()).get(path).set(this.headers(headers)));
  }

  /** POST exactly as given, without fetching a CSRF token. */
  async send(path: string, body?: object, headers: Record<string, string> = {}): Promise<Response> {
    const call = request(this.app.getHttpServer()).post(path).set(this.headers(headers));
    return this.keep(await (body ? call.send(body) : call));
  }

  /** POST as the frontend does: with a fresh CSRF token. */
  async post(path: string, body?: object, headers: Record<string, string> = {}): Promise<Response> {
    const token = await this.csrfToken();
    return this.send(path, body, { 'X-CSRF-Token': token, ...headers });
  }

  async csrfToken(): Promise<string> {
    const response = await this.get('/api/auth/csrf');
    return (response.body as { csrfToken: string }).csrfToken;
  }

  private headers(extra: Record<string, string>): Record<string, string> {
    const cookie = [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ');
    return { 'X-Forwarded-For': this.ip, ...(cookie && { Cookie: cookie }), ...extra };
  }

  private keep(response: Response): Response {
    for (const line of setCookies(response)) {
      const [pair = ''] = line.split(';');
      const separator = pair.indexOf('=');
      const name = pair.slice(0, separator);
      const value = pair.slice(separator + 1);
      if (value) this.cookies.set(name, value);
      else this.cookies.delete(name);
    }
    return response;
  }
}
