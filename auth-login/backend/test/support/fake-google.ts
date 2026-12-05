import { createHash, randomUUID } from 'node:crypto';
import type {
  AuthorizationRequest,
  CodeExchange,
  GoogleIdentity,
  GoogleOidcPort,
} from '../../src/modules/auth/application/google-oidc.port.js';

interface Grant {
  identity: GoogleIdentity;
  nonce: string;
  codeChallenge: string;
}

/**
 * Double of Google. Like the real one, it redeems each code once, only with the PKCE verifier of its
 * challenge, and rejects an ID token whose nonce is not the expected one.
 */
export class FakeGoogle implements GoogleOidcPort {
  private readonly grants = new Map<string, Grant>();
  exchanges = 0;
  unavailable = false;

  async authorizationUrl({ state, nonce, codeChallenge }: AuthorizationRequest): Promise<URL> {
    if (this.unavailable) throw new Error('Google is unavailable');
    return new URL(`https://google.test/auth?${new URLSearchParams({ state, nonce, code_challenge: codeChallenge })}`);
  }

  /** The user consents: returns the query of the callback. `nonce` forges the one of the ID token. */
  approve(authorizationUrl: string, identity: GoogleIdentity, { nonce }: { nonce?: string } = {}): URLSearchParams {
    const request = new URL(authorizationUrl).searchParams;
    const code = randomUUID();
    this.grants.set(code, {
      identity,
      nonce: nonce ?? request.get('nonce')!,
      codeChallenge: request.get('code_challenge')!,
    });
    return new URLSearchParams({ code, state: request.get('state')! });
  }

  async exchangeCode({ query, codeVerifier, nonce }: CodeExchange): Promise<GoogleIdentity> {
    this.exchanges += 1;
    const code = query.get('code') ?? '';
    const grant = this.grants.get(code);
    this.grants.delete(code);
    if (!grant) throw new Error('invalid_grant');
    if (createHash('sha256').update(codeVerifier).digest('base64url') !== grant.codeChallenge) {
      throw new Error('invalid_grant');
    }
    if (grant.nonce !== nonce) throw new Error('unexpected ID token nonce');
    return grant.identity;
  }
}
