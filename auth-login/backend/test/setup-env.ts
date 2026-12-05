// Environment of the test runs. CI and Compose already provide most variables.
process.env.NODE_ENV = 'test';
// No test may reach the real Google: the suites that enable it replace the client with a double
for (const name of ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI']) delete process.env[name];
const defaults = {
  DATABASE_URL: 'postgresql://auth:auth@localhost:5432/auth_login',
  APP_URL: 'http://localhost:5173',
  COOKIE_SECRET: 'test-only-cookie-secret-0123456789abcdef',
  COOKIE_SECURE: 'false',
  SMTP_HOST: 'localhost',
  SMTP_PORT: '1025',
  SMTP_SECURE: 'false',
  MAIL_FROM: 'App <no-reply@example.com>',
};
for (const [name, value] of Object.entries(defaults)) process.env[name] ??= value;
