import { generateKeyPairSync, type KeyObject, sign } from 'node:crypto';
import type { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../../../config/env.schema.js';
import { GoogleOidcClient } from './google-oidc.client.js';

const ISSUER = 'https://accounts.google.com';
const REDIRECT_URI = 'http://localhost:5173/api/auth/google/callback';
const env: Record<string, string> = {
  GOOGLE_CLIENT_ID: 'client-id',
  GOOGLE_CLIENT_SECRET: 'client-secret',
  GOOGLE_REDIRECT_URI: REDIRECT_URI,
};

const googleKeys = generateKeyPairSync('rsa', { modulusLength: 2048 });
const otherKeys = generateKeyPairSync('rsa', { modulusLength: 2048 });

const base64url = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

function idToken(claims: object, key: KeyObject): string {
  const content = `${base64url({ alg: 'RS256', kid: 'key-1' })}.${base64url(claims)}`;
  return `${content}.${sign('RSA-SHA256', Buffer.from(content), key).toString('base64url')}`;
}

const nowSeconds = () => Math.floor(Date.now() / 1000);

const validClaims = () => ({
  iss: ISSUER,
  aud: 'client-id',
  sub: 'sub-1',
  email: 'user@example.com',
  email_verified: true,
  nonce: 'the-nonce',
  iat: nowSeconds(),
  exp: nowSeconds() + 600,
});

/** Google as seen over HTTP, so that the real `openid-client` runs without any network. */
function stubGoogle() {
  const google = {
    claims: {} as object,
    signingKey: googleKeys.privateKey,
    discoveryFails: false,
    tokenRequests: [] as URLSearchParams[],
  };
  const fetchStub = vi.fn(async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    if (url === `${ISSUER}/.well-known/openid-configuration`) {
      if (google.discoveryFails) return new Response('unavailable', { status: 503 });
      return Response.json({
        issuer: ISSUER,
        authorization_endpoint: `${ISSUER}/o/oauth2/v2/auth`,
        token_endpoint: 'https://oauth2.googleapis.com/token',
        jwks_uri: 'https://www.googleapis.com/oauth2/v3/certs',
        response_types_supported: ['code'],
        subject_types_supported: ['public'],
        id_token_signing_alg_values_supported: ['RS256'],
      });
    }
    if (url === 'https://www.googleapis.com/oauth2/v3/certs') {
      return Response.json({ keys: [{ ...googleKeys.publicKey.export({ format: 'jwk' }), kid: 'key-1', use: 'sig' }] });
    }
    if (url === 'https://oauth2.googleapis.com/token') {
      google.tokenRequests.push(new URLSearchParams(String(init?.body)));
      return Response.json({
        access_token: 'access-token',
        token_type: 'Bearer',
        id_token: idToken(google.claims, google.signingKey),
      });
    }
    throw new Error(`unexpected request to ${url}`);
  });
  vi.stubGlobal('fetch', fetchStub);
  return google;
}

describe('GoogleOidcClient', () => {
  let google: ReturnType<typeof stubGoogle>;
  let client: GoogleOidcClient;

  beforeEach(() => {
    google = stubGoogle();
    google.claims = validClaims();
    client = new GoogleOidcClient({ getOrThrow: (name: string) => env[name] } as unknown as ConfigService<Env, true>);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const exchange = (query: Record<string, string> = {}) =>
    client.exchangeCode({
      query: new URLSearchParams({ code: 'the-code', state: 'the-state', ...query }),
      codeVerifier: 'v'.repeat(43),
      state: 'the-state',
      nonce: 'the-nonce',
    });

  it('builds the authorization request with code, PKCE S256, state, nonce and the scopes', async () => {
    const url = await client.authorizationUrl({ state: 'the-state', nonce: 'the-nonce', codeChallenge: 'challenge' });

    expect(url.origin + url.pathname).toBe(`${ISSUER}/o/oauth2/v2/auth`);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: 'client-id',
      response_type: 'code',
      redirect_uri: REDIRECT_URI,
      scope: 'openid email profile',
      state: 'the-state',
      nonce: 'the-nonce',
      code_challenge: 'challenge',
      code_challenge_method: 'S256',
    });
  });

  it('redeems the code with the verifier and returns the claims of the ID token', async () => {
    await expect(exchange({ scope: 'openid email' })).resolves.toEqual({
      subject: 'sub-1',
      email: 'user@example.com',
      emailVerified: true,
      hostedDomain: undefined,
    });
    expect(Object.fromEntries(google.tokenRequests[0]!)).toMatchObject({
      grant_type: 'authorization_code',
      code: 'the-code',
      code_verifier: 'v'.repeat(43),
      redirect_uri: REDIRECT_URI,
      client_id: 'client-id',
      client_secret: 'client-secret',
    });
  });

  it.each([
    ['example.com', 'example.com'],
    [true, undefined],
  ])('reads the hosted domain of hd=%j', async (hd, hostedDomain) => {
    google.claims = { ...validClaims(), hd };

    await expect(exchange()).resolves.toMatchObject({ hostedDomain });
  });

  it.each([false, 'true', undefined])('treats email_verified=%j as not verified', async (value) => {
    google.claims = { ...validClaims(), email_verified: value };

    await expect(exchange()).resolves.toMatchObject({ emailVerified: false });
  });

  it.each([
    ['another nonce', { nonce: 'other' }],
    ['no nonce', { nonce: undefined }],
    ['another issuer', { iss: 'https://evil.example.com' }],
    ['another audience', { aud: 'other-client' }],
    ['an expired token', { iat: nowSeconds() - 7200, exp: nowSeconds() - 3600 }],
  ])('rejects an ID token with %s', async (_name, claims) => {
    google.claims = { ...validClaims(), ...claims };

    await expect(exchange()).rejects.toThrow();
  });

  it('rejects an ID token signed with another key', async () => {
    google.signingKey = otherKeys.privateKey;

    await expect(exchange()).rejects.toThrow();
  });

  it('rejects another state without redeeming the code', async () => {
    await expect(exchange({ state: 'other' })).rejects.toThrow();
    expect(google.tokenRequests).toEqual([]);
  });

  it('tries the discovery again after a failure', async () => {
    google.discoveryFails = true;
    await expect(exchange()).rejects.toThrow();

    google.discoveryFails = false;
    await expect(exchange()).resolves.toMatchObject({ subject: 'sub-1' });
  });
});
