import { z } from 'zod';

const flag = z.enum(['true', 'false']).transform((value) => value === 'true');
const positiveInt = z.coerce.number().int().positive();
const port = positiveInt.max(65535);

/** `true`, `false` or the number of proxy hops, as Express expects it. */
const trustProxy = z
  .string()
  .regex(/^(true|false|\d+)$/, 'must be true, false or a number of hops')
  .transform((value) => (value === 'true' ? true : value === 'false' ? false : Number(value)));

/** The secrets of .env.example start like this: anyone can read them, so production rejects them. */
export const isPublishedSecret = (value: string): boolean => value.startsWith('dev-only-');

/** Not for a URL that cannot be read: its own rule already reports it, and `new URL` would throw. */
const lacksHttps = (url: string): boolean => URL.canParse(url) && new URL(url).protocol !== 'https:';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']),
    PORT: port.default(3000),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    // Without the final slash: paths are appended to it
    APP_URL: z.url({ protocol: /^https?$/ }).transform((url) => url.replace(/\/+$/, '')),
    COOKIE_SECRET: z.string().min(32),
    COOKIE_SECURE: flag,
    TRUST_PROXY: trustProxy.default(false),
    SESSION_TTL_DAYS: positiveInt.default(30),
    SESSION_IDLE_DAYS: positiveInt.default(7),
    EMAIL_VERIFICATION_TTL_HOURS: positiveInt.default(24),
    PASSWORD_RESET_TTL_MINUTES: positiveInt.default(30),
    EMAIL_CHANGE_TTL_MINUTES: positiveInt.default(60),
    SMTP_HOST: z.string(),
    SMTP_PORT: port,
    SMTP_SECURE: flag,
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    MAIL_FROM: z.string(),
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional(),
    GOOGLE_REDIRECT_URI: z.url({ protocol: /^https?$/ }).optional(),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production') {
      const reject = (name: keyof typeof env, problem: string) =>
        ctx.addIssue({ code: 'custom', path: [name], message: `${problem} when NODE_ENV=production` });
      if (!env.COOKIE_SECURE) reject('COOKIE_SECURE', 'must be true');
      if (isPublishedSecret(env.COOKIE_SECRET)) reject('COOKIE_SECRET', 'must not be the value of .env.example');
      if (lacksHttps(env.APP_URL)) reject('APP_URL', 'must use https');
      if (env.GOOGLE_CLIENT_ID && env.GOOGLE_REDIRECT_URI && lacksHttps(env.GOOGLE_REDIRECT_URI)) {
        reject('GOOGLE_REDIRECT_URI', 'must use https');
      }
      // It would trust any X-Forwarded-For, which lets clients dodge the rate limits
      if (env.TRUST_PROXY === true) reject('TRUST_PROXY', 'must be false or a number of hops');
    }
    // One without the other would leave Google disabled without saying why
    if (Boolean(env.GOOGLE_CLIENT_ID) !== Boolean(env.GOOGLE_CLIENT_SECRET)) {
      const [missing, present] = env.GOOGLE_CLIENT_ID
        ? ['GOOGLE_CLIENT_SECRET', 'GOOGLE_CLIENT_ID']
        : ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'];
      ctx.addIssue({ code: 'custom', path: [missing], message: `is required when ${present} is set (set both or none)` });
    }
    if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && !env.GOOGLE_REDIRECT_URI) {
      ctx.addIssue({ code: 'custom', path: ['GOOGLE_REDIRECT_URI'], message: 'is required when Google is configured' });
    }
  });

export type Env = z.infer<typeof envSchema>;

/** Validates the environment. The error names the variables but never prints their values. */
export function parseEnv(source: Record<string, unknown>): Env {
  // An empty value (`SMTP_USER=`) means "not set"
  const input = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''));
  const result = envSchema.safeParse(input);
  if (result.success) return result.data;

  const problems = result.error.issues.map((issue) => {
    const name = issue.path.join('.');
    // Our own rules explain themselves; for the rest, a missing variable is the clearer message
    const missing = issue.code !== 'custom' && input[name] === undefined;
    return `- ${name}: ${missing ? 'is required' : issue.message}`;
  });
  throw new Error(`Invalid environment configuration:\n${problems.join('\n')}`);
}
