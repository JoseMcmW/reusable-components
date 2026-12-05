import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NestFactory } from '@nestjs/core';
import { z, ZodError } from 'zod';
import { AppModule } from '../app.module.js';
import { AdminSeedService } from '../modules/auth/application/admin-seed.service.js';

async function seed(): Promise<void> {
  // Outside Compose the variables come from auth-login/.env; existing ones win
  const envFile = fileURLToPath(new URL('../../../.env', import.meta.url));
  if (process.env.NODE_ENV !== 'production' && existsSync(envFile)) process.loadEnvFile(envFile);

  const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
  if (!email || !password) throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD are required');

  const app = await NestFactory.createApplicationContext(AppModule, { abortOnError: false, logger: ['error', 'warn'] });
  try {
    const { outcome, emailVerified } = await app.get(AdminSeedService).ensureAdmin(email, password);
    console.log(`Admin ${outcome}`);
    if (!emailVerified) {
      console.warn('This account is not verified: use "forgot password" to set a password and verify it.');
    }
  } finally {
    await app.close();
  }
}

seed().catch((error: unknown) => {
  // Validation problems of ADMIN_EMAIL or ADMIN_PASSWORD, without echoing the values
  const message = error instanceof ZodError ? z.prettifyError(error) : error instanceof Error ? error.message : error;
  console.error(`Admin seed failed: ${String(message)}`);
  process.exit(1);
});
