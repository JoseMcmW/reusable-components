// Fake OpenID provider for the "google" E2E suite. Inside the Compose network it answers as
// accounts.google.com (DNS alias plus a throwaway certificate created at startup, trusted by the API
// through NODE_EXTRA_CA_CERTS). It never talks to Google. Never use it outside tests.
import { execFileSync } from 'node:child_process';
import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createServer as createTlsServer } from 'node:https';

const ISSUER = 'https://accounts.google.com';
// The consent step, as the browser reaches it
const AUTHORIZE = 'https://fake-google:9443/authorize';
const CERT = '/certs/ca.crt';
const KEY = '/tmp/key.pem';

execFileSync('openssl', [
  ...['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2'],
  ...['-keyout', KEY, '-out', '/tmp/ca.crt', '-subj', '/CN=accounts.google.com'],
  ...['-addext', 'subjectAltName=DNS:accounts.google.com,DNS:fake-google'],
]);
const tls = { key: readFileSync(KEY), cert: readFileSync('/tmp/ca.crt') };

const signingKey = generateKeyPairSync('rsa', { modulusLength: 2048 });
const foreignKey = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...signingKey.publicKey.export({ format: 'jwk' }), kid: 'e2e', alg: 'RS256', use: 'sig' };
const grants = new Map();
let identity = { sub: 'e2e-default', email: 'default@gmail.com', email_verified: true };

const readBody = async (request) => {
  let body = '';
  for await (const chunk of request) body += chunk;
  return body;
};
const json = (response, status, value) =>
  response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(value));
const base64url = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

function idToken({ identity: { tamper, ...claims }, clientId, nonce }) {
  const now = Math.floor(Date.now() / 1000);
  const payload = { iss: ISSUER, aud: clientId, iat: now, exp: now + 300, nonce, ...claims };
  if (tamper === 'nonce') payload.nonce = 'another-nonce';
  if (tamper === 'aud') payload.aud = 'another-client';
  if (tamper === 'iss') payload.iss = 'https://evil.test';
  if (tamper === 'exp') Object.assign(payload, { iat: now - 7200, exp: now - 3600 });
  const unsigned = `${base64url({ alg: 'RS256', kid: 'e2e', typ: 'JWT' })}.${base64url(payload)}`;
  const key = (tamper === 'key' ? foreignKey : signingKey).privateKey;
  return `${unsigned}.${sign('sha256', Buffer.from(unsigned), key).toString('base64url')}`;
}

/** Server side of the provider: what the API calls. */
async function provider(request, response) {
  const { pathname } = new URL(request.url, ISSUER);
  if (pathname === '/.well-known/openid-configuration') {
    return json(response, 200, {
      issuer: ISSUER,
      authorization_endpoint: AUTHORIZE,
      token_endpoint: `${ISSUER}/token`,
      jwks_uri: `${ISSUER}/jwks`,
      response_types_supported: ['code'],
      subject_types_supported: ['public'],
      id_token_signing_alg_values_supported: ['RS256'],
      code_challenge_methods_supported: ['S256'],
    });
  }
  if (pathname === '/jwks') return json(response, 200, { keys: [jwk] });
  if (pathname !== '/token') return json(response, 404, {});

  const form = new URLSearchParams(await readBody(request));
  const grant = grants.get(form.get('code'));
  grants.delete(form.get('code'));
  const challenge = createHash('sha256').update(form.get('code_verifier') ?? '').digest('base64url');
  if (!grant || challenge !== grant.challenge || form.get('redirect_uri') !== grant.redirectUri) {
    return json(response, 400, { error: 'invalid_grant' });
  }
  return json(response, 200, {
    access_token: randomBytes(16).toString('hex'),
    token_type: 'Bearer',
    expires_in: 300,
    id_token: idToken(grant),
  });
}

/** Browser side: the tests choose the next identity, and /authorize stands for the consent screen. */
async function browser(request, response) {
  const url = new URL(request.url, 'http://fake-google');
  if (url.pathname === '/health') return json(response, 200, {});
  if (request.method === 'POST' && url.pathname === '/identity') {
    identity = JSON.parse(await readBody(request));
    return json(response, 200, {});
  }
  if (url.pathname !== '/authorize') return json(response, 404, {});
  const query = url.searchParams;
  const code = randomBytes(16).toString('hex');
  grants.set(code, {
    identity,
    nonce: query.get('nonce'),
    challenge: query.get('code_challenge'),
    clientId: query.get('client_id'),
    redirectUri: query.get('redirect_uri'),
  });
  const back = new URL(query.get('redirect_uri'));
  back.search = new URLSearchParams({ code, state: query.get('state') }).toString();
  return response.writeHead(302, { location: back.href }).end();
}

createTlsServer(tls, provider).listen(443);
createTlsServer(tls, browser).listen(9443);
createServer(browser).listen(9090);

// Published only once the servers are set up; the rename makes it appear complete
writeFileSync(`${CERT}.tmp`, tls.cert);
renameSync(`${CERT}.tmp`, CERT);
