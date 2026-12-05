import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as oidc from 'openid-client';
import type { Env } from '../../../config/env.schema.js';
import {
  type AuthorizationRequest,
  type CodeExchange,
  type GoogleIdentity,
  GoogleOidcPort,
} from '../application/google-oidc.port.js';

const ISSUER = new URL('https://accounts.google.com');
const SCOPE = 'openid email profile';
const TIMEOUT_SECONDS = 10;

/** `GoogleOidcPort` over `openid-client`. Discovery happens on first use, so startup needs no network. */
@Injectable()
export class GoogleOidcClient extends GoogleOidcPort {
  private discovery?: Promise<oidc.Configuration>;

  constructor(private readonly config: ConfigService<Env, true>) {
    super();
  }

  async authorizationUrl({ state, nonce, codeChallenge }: AuthorizationRequest): Promise<URL> {
    return oidc.buildAuthorizationUrl(await this.provider(), {
      redirect_uri: this.redirectUri().href,
      scope: SCOPE,
      state,
      nonce,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    });
  }

  async exchangeCode({ query, codeVerifier, state, nonce }: CodeExchange): Promise<GoogleIdentity> {
    // The configured address, not the one of the request: a proxy may have rewritten host or scheme
    const callback = this.redirectUri();
    callback.search = query.toString();
    const tokens = await oidc.authorizationCodeGrant(await this.provider(), callback, {
      pkceCodeVerifier: codeVerifier,
      expectedState: state,
      expectedNonce: nonce,
      idTokenExpected: true,
    });
    const claims = tokens.claims();
    if (!claims) throw new Error('Google answered without an ID token');
    return {
      subject: claims.sub,
      email: typeof claims.email === 'string' ? claims.email : undefined,
      emailVerified: claims.email_verified === true,
      hostedDomain: typeof claims.hd === 'string' ? claims.hd : undefined,
    };
  }

  private redirectUri(): URL {
    return new URL(this.config.getOrThrow<string>('GOOGLE_REDIRECT_URI'));
  }

  /** A failed discovery is not remembered: the next sign-in tries again. */
  private provider(): Promise<oidc.Configuration> {
    this.discovery ??= oidc
      .discovery(
        ISSUER,
        this.config.getOrThrow<string>('GOOGLE_CLIENT_ID'),
        this.config.getOrThrow<string>('GOOGLE_CLIENT_SECRET'),
        undefined,
        // Verifies the signature of the ID token, which the library skips by default in the code flow
        { execute: [oidc.enableNonRepudiationChecks], timeout: TIMEOUT_SECONDS },
      )
      .catch((error: unknown) => {
        this.discovery = undefined;
        throw error;
      });
    return this.discovery;
  }
}
