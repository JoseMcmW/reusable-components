import type { AuthConfig, LoginInput, PublicUser } from '@auth-login/contract';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppError } from '../../../common/errors/app-error.js';
import type { Env } from '../../../config/env.schema.js';
import { UserRepository } from '../data/user.repository.js';
import { AuthEvents } from './auth-events.js';
import { isGoogleEnabled } from './google-settings.js';
import { PasswordHasher } from './password-hasher.js';
import { toPublicUser } from './public-user.js';
import { SessionService } from './session.service.js';

@Injectable()
export class LoginService {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly sessions: SessionService,
    private readonly events: AuthEvents,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** Sign-in methods the client may offer. */
  publicConfig(): AuthConfig {
    return { googleEnabled: isGoogleEnabled(this.config) };
  }

  /** `previousToken`: the session the caller still carries; it is revoked once the new one exists. */
  async execute(
    { email, password }: LoginInput,
    previousToken?: string,
  ): Promise<{ user: PublicUser; sessionToken: string }> {
    const user = await this.users.findByEmail(email);
    // Always runs a hash, so that unknown emails take as long as wrong passwords
    const matches = await this.hasher.verify(user?.passwordHash ?? null, password);
    if (!user || !matches) throw this.rejection('INVALID_CREDENTIALS', user?.id);
    // Only reachable with the right password
    if (!user.emailVerifiedAt) throw this.rejection('EMAIL_NOT_VERIFIED', user.id);

    const sessionToken = await this.sessions.create(user.id, user.passwordHash);
    if (!sessionToken) throw this.rejection('INVALID_CREDENTIALS', user.id);
    if (previousToken) await this.sessions.revoke(previousToken);
    this.events.record('login_succeeded', user.id);
    return { user: toPublicUser(user), sessionToken };
  }

  private rejection(code: 'INVALID_CREDENTIALS' | 'EMAIL_NOT_VERIFIED', userId?: string): AppError {
    this.events.record('login_failed', userId);
    return new AppError(code);
  }
}
