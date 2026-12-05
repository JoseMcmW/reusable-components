export interface AuthorizationRequest {
  state: string;
  nonce: string;
  /** PKCE, method S256. */
  codeChallenge: string;
}

export interface CodeExchange {
  /** Query string Google sent to the callback. */
  query: URLSearchParams;
  codeVerifier: string;
  state: string;
  nonce: string;
}

/** Claims of a validated ID token. */
export interface GoogleIdentity {
  /** `sub` claim: stable identifier of the Google account. */
  subject: string;
  email: string | undefined;
  emailVerified: boolean;
  /** `hd` claim: the Google Workspace domain of the account, if it belongs to one. */
  hostedDomain: string | undefined;
}

/** Google as an OpenID Connect provider; implemented in `data/`, replaced by a double in tests. */
export abstract class GoogleOidcPort {
  abstract authorizationUrl(request: AuthorizationRequest): Promise<URL>;

  /**
   * Redeems the authorization code. Rejects unless the state matches and the ID token is valid
   * (signature, issuer, audience, expiry and nonce).
   */
  abstract exchangeCode(exchange: CodeExchange): Promise<GoogleIdentity>;
}
