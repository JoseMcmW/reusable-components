import type { Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { vi } from 'vitest';

/** Starts the real application with the current environment, plus optional test-only controllers. */
export async function createApp(
  controllers: Type[] = [],
  /** Replaces the SMTP adapter. */
  { mail }: { mail?: object } = {},
): Promise<NestExpressApplication> {
  // The environment is read when the modules are imported
  vi.resetModules();
  const { AppModule } = await import('../src/app.module.js');
  const { configureApp } = await import('../src/app.setup.js');
  const { MailPort } = await import('../src/modules/mail/application/mail.port.js');
  const builder = Test.createTestingModule({ imports: [AppModule], controllers });
  if (mail) builder.overrideProvider(MailPort).useValue(mail);
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
  configureApp(app);
  await app.init();
  return app;
}
