import { Module } from '@nestjs/common';
import { SessionAuthenticator } from '../../common/auth/session-authenticator.js';
import { MailModule } from '../mail/mail.module.js';
import { AdminSeedService } from './application/admin-seed.service.js';
import { AuthEvents } from './application/auth-events.js';
import { EmailChangeService } from './application/email-change.service.js';
import { GoogleLoginService } from './application/google-login.service.js';
import { GoogleOidcPort } from './application/google-oidc.port.js';
import { LoginService } from './application/login.service.js';
import { OneTimeTokenService } from './application/one-time-token.service.js';
import { Argon2PasswordHasher, PasswordHasher } from './application/password-hasher.js';
import { PasswordResetService } from './application/password-reset.service.js';
import { PendingAuthorizations } from './application/pending-authorization.js';
import { RegistrationService } from './application/registration.service.js';
import { SessionService } from './application/session.service.js';
import { AuthTokenRepository } from './data/auth-token.repository.js';
import { GoogleOidcClient } from './data/google-oidc.client.js';
import { OAuthAccountRepository } from './data/oauth-account.repository.js';
import { SessionRepository } from './data/session.repository.js';
import { TransactionRunner } from './data/transaction.js';
import { UserRepository } from './data/user.repository.js';
import { AuthController } from './http/auth.controller.js';
import { GoogleController } from './http/google.controller.js';
import { SessionCookie } from './http/session-cookie.js';

@Module({
  imports: [MailModule],
  controllers: [AuthController, GoogleController],
  providers: [
    UserRepository,
    SessionRepository,
    AuthTokenRepository,
    OAuthAccountRepository,
    TransactionRunner,
    AuthEvents,
    { provide: PasswordHasher, useClass: Argon2PasswordHasher },
    SessionService,
    { provide: SessionAuthenticator, useExisting: SessionService },
    OneTimeTokenService,
    RegistrationService,
    LoginService,
    PasswordResetService,
    EmailChangeService,
    AdminSeedService,
    { provide: GoogleOidcPort, useClass: GoogleOidcClient },
    PendingAuthorizations,
    GoogleLoginService,
    SessionCookie,
  ],
  exports: [SessionAuthenticator, AdminSeedService],
})
export class AuthModule {}
