import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequest } from '../auth/authenticated-user.js';
import { SessionAuthenticator } from '../auth/session-authenticator.js';
import { CookiesService } from '../cookies/cookies.service.js';
import { IS_PUBLIC_KEY } from '../decorators/public.js';
import { AppError } from '../errors/app-error.js';

/** Global: every endpoint requires a valid session unless it is marked `@Public()`. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly cookies: CookiesService,
    private readonly sessions: SessionAuthenticator,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [context.getHandler(), context.getClass()])) {
      return true;
    }
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.cookies.read(request, 'sid');
    const user = token ? await this.sessions.authenticate(token) : null;
    if (!user) throw new AppError('UNAUTHENTICATED');
    request.user = user;
    return true;
  }
}
