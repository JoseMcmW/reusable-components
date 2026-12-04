import { fileURLToPath } from 'node:url';
import { ConfigModule } from '@nestjs/config';
import { parseEnv } from './env.schema.js';

/** Loads and validates the environment once; `ConfigService` is available everywhere. */
export const AppConfigModule = ConfigModule.forRoot({
  isGlobal: true,
  validate: parseEnv,
  // auth-login/.env, for runs outside Compose. Tests and production use real variables only.
  envFilePath: fileURLToPath(new URL('../../../.env', import.meta.url)),
  ignoreEnvFile: process.env.NODE_ENV === 'test' || process.env.NODE_ENV === 'production',
});
