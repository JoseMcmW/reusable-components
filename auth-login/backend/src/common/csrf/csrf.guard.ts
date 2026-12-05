import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { CookiesService } from '../cookies/cookies.service.js';
import { AppError } from '../errors/app-error.js';
import { CSRF_HEADER, CsrfService } from './csrf.service.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const single = (value: string | string[] | undefined) => (typeof value === 'string' ? value : undefined);

/** Protects every state changing request, public ones included. */
@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(
    private readonly csrf: CsrfService,
    private readonly cookies: CookiesService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(request.method)) return true;

    const { headers } = request;
    const allowed =
      this.csrf.isAllowedOrigin(headers.origin, single(headers['sec-fetch-site'])) &&
      this.csrf.isValidToken(
        single(headers[CSRF_HEADER]),
        this.cookies.read(request, 'csrf'),
        this.cookies.read(request, 'sid'),
      );
    if (!allowed) throw new AppError('CSRF_INVALID');
    return true;
  }
}
