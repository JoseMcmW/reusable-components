import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { CsrfGuard } from './common/csrf/csrf.guard.js';
import { RolesGuard } from './common/guards/roles.guard.js';
import { SessionGuard } from './common/guards/session.guard.js';
import { PrismaModule } from './common/prisma/prisma.module.js';
import { RateLimitGuard } from './common/rate-limit/rate-limit.guard.js';
import { RateLimitModule } from './common/rate-limit/rate-limit.module.js';
import { SecurityModule } from './common/security.module.js';
import { AppConfigModule } from './config/config.module.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { HealthModule } from './modules/health/health.module.js';

@Module({
  imports: [AppConfigModule, PrismaModule, SecurityModule, RateLimitModule, AuthModule, AdminModule, HealthModule],
  providers: [
    // The order matters. CSRF first: a foreign site cannot spend the rate limit of a visitor. The session
    // goes before the rate limit because the `user` scope counts per signed in user (anonymous requests to
    // a private endpoint are answered 401 without spending any counter)
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: SessionGuard },
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
