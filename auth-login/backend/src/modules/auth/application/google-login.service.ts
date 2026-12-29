import { emailSchema } from '@auth-login/contract';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BackgroundTasks } from '../../../common/background/background-tasks.js';
import { safeEquals, sha256Base64Url } from '../../../common/crypto/tokens.js';
import { errorLabel } from '../../../common/errors/error-label.js';
import type { Env } from '../../../config/env.schema.js';
import { AuthMailer } from '../../mail/application/auth-mailer.js';
import { OAuthAccountRepository } from '../data/oauth-account.repository.js';
import { SessionRepository } from '../data/session.repository.js';
import { type Transaction, TransactionRunner } from '../data/transaction.js';
import { UserRepository, type UserRecord } from '../data/user.repository.js';
import { AuthEvents } from './auth-events.js';
import { type GoogleIdentity, GoogleOidcPort } from './google-oidc.port.js';
import { isGoogleEnabled } from './google-settings.js';
import { OneTimeTokenService } from './one-time-token.service.js';
import { PendingAuthorizations } from './pending-authorization.js';
import { safeReturnTo } from './return-to.js';
import { SessionService } from './session.service.js';

const PROVIDER = 'google';

/** `?error=` codes of the contract; the frontend turns them into messages. */
export type GoogleErrorCode =
  | 'google_failed'
  | 'google_email_not_verified'
  | 'google_account_conflict'
  | 'google_disabled'
  | 'google_link_requires_password'
  | 'google_rate_limited';

/**
 * Whether Google runs the mail of the address: a Gmail one, or one of the Workspace domain of the
 * account. For any other address, `email_verified` only tells that it was proved once to Google.
 */
function isAuthoritativeFor(email: string, hostedDomain: string | undefined): boolean {
  const domain = email.slice(email.lastIndexOf('@') + 1).toLowerCase();
  return domain === 'gmail.com' || domain === hostedDomain?.toLowerCase();
}

interface SignIn {
  userId: string;
  sessionToken: string;
  /** Set when this sign-in linked Google to an account that already existed. */
  linked?: { email: string; claimed: boolean };
}

class GoogleRejection extends Error {
  /** `userId`: the account with that email, when the rejection is about it. */
  constructor(
    readonly code: GoogleErrorCode,
    readonly userId?: string,
  ) {
    super(code);
  }
}

export interface GoogleRedirect {
  redirectUrl: string;
}

export type GoogleStart = GoogleRedirect & { pendingCookie?: string };
export type GoogleCompletion = GoogleRedirect & { sessionToken?: string };

export interface GoogleCallback {
  query: URLSearchParams;
  pendingCookie: string | undefined;
  /** The session the caller still carries; it is revoked once the new one exists. */
  previousToken: string | undefined;
}

/**
 * Sign-in with Google and the account linking rules. It does not throw: the browser is navigating, so
 * every outcome is a redirect, and a failure only carries a code.
 */
@Injectable()
export class GoogleLoginService {
  private readonly logger = new Logger(GoogleLoginService.name);
  private readonly enabled: boolean;
  private readonly appUrl: string;

  constructor(
    private readonly google: GoogleOidcPort,
    private readonly pendingAuthorizations: PendingAuthorizations,
    private readonly users: UserRepository,
    private readonly accounts: OAuthAccountRepository,
    private readonly sessionRepository: SessionRepository,
    private readonly sessions: SessionService,
    private readonly tokens: OneTimeTokenService,
    private readonly transactions: TransactionRunner,
    private readonly mailer: AuthMailer,
    private readonly background: BackgroundTasks,
    private readonly events: AuthEvents,
    config: ConfigService<Env, true>,
  ) {
    this.enabled = isGoogleEnabled(config);
    this.appUrl = config.get('APP_URL', { infer: true });
  }

  async start(returnTo: unknown): Promise<GoogleStart> {
    if (!this.enabled) return this.failure('google_disabled');
    try {
      const pending = this.pendingAuthorizations.create(safeReturnTo(returnTo));
      const url = await this.google.authorizationUrl({
        state: pending.state,
        nonce: pending.nonce,
        codeChallenge: sha256Base64Url(pending.codeVerifier),
      });
      return { redirectUrl: url.href, pendingCookie: this.pendingAuthorizations.seal(pending) };
    } catch (error) {
      return this.failureFrom(error);
    }
  }

  async complete({ query, pendingCookie, previousToken }: GoogleCallback): Promise<GoogleCompletion> {
    if (!this.enabled) return this.failure('google_disabled');
    try {
      const pending = this.pendingAuthorizations.open(pendingCookie);
      // The state ties the callback to the browser that started it; `error`: the user did not consent
      if (!pending || !safeEquals(query.get('state') ?? '', pending.state) || query.has('error') || !query.get('code')) {
        throw new GoogleRejection('google_failed');
      }
      const { codeVerifier, state, nonce, returnTo } = pending;
      const identity = await this.google.exchangeCode({ query, codeVerifier, state, nonce });
      const { userId, sessionToken, linked } = await this.signIn(identity);
      if (linked) this.reportLink(userId, linked);
      if (previousToken) await this.sessions.revoke(previousToken);
      this.events.record('login_succeeded', userId);
      return { redirectUrl: `${this.appUrl}${returnTo}`, sessionToken };
    } catch (error) {
      this.events.record('login_failed', error instanceof GoogleRejection ? error.userId : undefined);
      return this.failureFrom(error);
    }
  }

  /** Outcome of a navigation refused by the rate limit, before any of the above runs. */
  rateLimited(): GoogleRedirect {
    return this.failure('google_rate_limited');
  }

  /** Outcome of a navigation whose attempts could not be counted. */
  unavailable(): GoogleRedirect {
    return this.failure('google_failed');
  }

  /** Applies the linking rules of the contract and opens the session. */
  private async signIn({ subject, email, emailVerified, hostedDomain }: GoogleIdentity): Promise<SignIn> {
    // A linked account is recognized by its subject, whatever its email is now
    const linked = await this.accounts.findByProviderAccount(PROVIDER, subject);
    if (linked) {
      return this.transactions.run(async (tx) => {
        await this.users.lock(linked.userId, tx);
        return { userId: linked.userId, sessionToken: await this.sessions.open(linked.userId, tx) };
      });
    }

    // Nothing is created or linked on the word of an email Google has not verified
    if (!emailVerified) throw new GoogleRejection('google_email_not_verified');
    const address = emailSchema.parse(email);

    return this.transactions.run(async (tx) => {
      const created = await this.users.create(
        { email: address, passwordHash: null, emailVerifiedAt: new Date(), role: 'user' },
        tx,
      );
      if (created) {
        await this.accounts.create({ userId: created.id, provider: PROVIDER, providerAccountId: subject }, tx);
        return { userId: created.id, sessionToken: await this.sessions.open(created.id, tx) };
      }
      const existing = await this.users.findByEmail(address, tx);
      if (!existing) throw new Error('The account disappeared while linking it');
      const outcome = await this.link(existing, subject, isAuthoritativeFor(address, hostedDomain), tx);
      return {
        userId: existing.id,
        sessionToken: await this.sessions.open(existing.id, tx),
        linked: outcome === 'unchanged' ? undefined : { email: address, claimed: outcome === 'claimed' },
      };
    });
  }

  private async link(
    { id: userId, email }: UserRecord,
    subject: string,
    authoritative: boolean,
    tx: Transaction,
  ): Promise<'unchanged' | 'linked' | 'claimed'> {
    const locked = await this.users.lock(userId, tx);
    const current = await this.accounts.findByUser(userId, PROVIDER, tx);
    if (current) {
      if (current.providerAccountId !== subject) throw new GoogleRejection('google_account_conflict', userId);
      return 'unchanged'; // Linked meanwhile by a concurrent request
    }
    // Found by an address it no longer has: Google vouched for that one, not for this account
    if (locked?.email !== email) throw new GoogleRejection('google_failed', userId);
    // Read under the lock: it may have been verified meanwhile
    const user = await this.users.findById(userId, tx);
    const claimed = !user?.emailVerifiedAt;
    if (claimed) await this.takeOver(userId, tx);
    // The owner proved the email here: only whoever runs that mail may add another way in
    else if (!authoritative) throw new GoogleRejection('google_link_requires_password', userId);
    await this.accounts.create({ userId, provider: PROVIDER, providerAccountId: subject }, tx);
    return claimed ? 'claimed' : 'linked';
  }

  /** There is a new way into the account: its owner is told by email. */
  private reportLink(userId: string, { email, claimed }: NonNullable<SignIn['linked']>): void {
    this.events.record(claimed ? 'google_claimed' : 'google_linked', userId);
    this.background.run('google linked notice', async () => {
      if (claimed) await this.mailer.sendGoogleClaimed(email);
      else await this.mailer.sendGoogleLinked(email);
    });
  }

  /**
   * Nobody had proved owning the email of this account, so someone else may have registered it in
   * advance: the password, sessions and pending tokens obtained that way end. Google vouches for the
   * owner, who can set a password by recovering it.
   */
  private async takeOver(userId: string, tx: Transaction): Promise<void> {
    await this.users.setPasswordHash(userId, null, tx);
    await this.users.markEmailVerified(userId, new Date(), tx);
    await this.sessionRepository.deleteAllForUser(userId, tx);
    await this.tokens.invalidateAll(userId, tx);
  }

  private failureFrom(error: unknown): GoogleRedirect {
    if (error instanceof GoogleRejection) return this.failure(error.code);
    this.logger.error(`Google sign-in failed: ${errorLabel(error)}`);
    return this.failure('google_failed');
  }

  private failure(code: GoogleErrorCode): GoogleRedirect {
    return { redirectUrl: `${this.appUrl}/login?error=${code}` };
  }
}
