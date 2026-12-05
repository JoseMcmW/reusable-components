import type { ConfigService } from '@nestjs/config';
import type { Env } from '../../../config/env.schema.js';

/** The environment schema accepts both credentials or none. */
export const isGoogleEnabled = (config: ConfigService<Env, true>): boolean =>
  Boolean(config.get('GOOGLE_CLIENT_ID', { infer: true }) && config.get('GOOGLE_CLIENT_SECRET', { infer: true }));
