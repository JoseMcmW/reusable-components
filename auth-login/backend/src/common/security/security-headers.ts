import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import helmet, { type HelmetOptions } from 'helmet';
import type { Env } from '../../config/env.schema.js';

/** The API uses no capability of the browser. */
const PERMISSIONS_POLICY = 'camera=(), microphone=(), geolocation=(), payment=(), usb=()';

type Directives = Record<string, string[]>;

/** The API answers data only: nothing it returns may load or run anything. */
const API_CSP: Directives = {
  defaultSrc: ["'none'"],
  baseUri: ["'none'"],
  formAction: ["'none'"],
  frameAncestors: ["'none'"],
};

/** Swagger UI (development only) is a page: its own scripts, inline styles and data: images. */
const DOCS_CSP: Directives = {
  defaultSrc: ["'self'"],
  styleSrc: ["'self'", "'unsafe-inline'"],
  imgSrc: ["'self'", 'data:'],
  objectSrc: ["'none'"],
  baseUri: ["'none'"],
  frameAncestors: ["'none'"],
};

/**
 * Security headers of the API. The frontend sets its own in `frontend/server.mjs`.
 * HSTS only in production, where the app requires HTTPS.
 */
export function useSecurityHeaders(app: NestExpressApplication, nodeEnv: Env['NODE_ENV']): void {
  const options = (directives: Directives): HelmetOptions => ({
    contentSecurityPolicy: { useDefaults: false, directives },
    strictTransportSecurity: nodeEnv === 'production' ? { maxAge: 31_536_000, includeSubDomains: false } : false,
    xFrameOptions: { action: 'deny' },
  });
  const api = helmet(options(API_CSP));
  const docs = nodeEnv === 'development' ? helmet(options(DOCS_CSP)) : api;

  app.use(function securityHeaders(request: Request, response: Response, next: NextFunction) {
    response.setHeader('Permissions-Policy', PERMISSIONS_POLICY);
    // Express routes ignore case, so must this check
    (request.path.toLowerCase().startsWith('/api/docs') ? docs : api)(request, response, next);
  });
}
