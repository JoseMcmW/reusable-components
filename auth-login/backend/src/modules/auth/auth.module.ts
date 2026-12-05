import { Module } from '@nestjs/common';
import { SessionAuthenticator } from '../../common/auth/session-authenticator.js';
import { MailModule } from '../mail/mail.module.js';
import { AdminSeedService } from './application/admin-seed.service.js';
import { LoginService } from './application/login.service.js';
import { OneTimeTokenService } from './application/one-time-token.service.js';
import { Argon2PasswordHasher, PasswordHasher } from './application/password-hasher.js';
import { PasswordResetService } from './application/password-reset.service.js';
import { RegistrationService } from './application/registration.service.js';
import { SessionService } from './application/session.service.js';
import { AuthTokenRepository } from './data/auth-token.repository.js';
import { SessionRepository } from './data/session.repository.js';
import { TransactionRunner } from './data/transaction.js';
import { UserRepository } from './data/user.repository.js';
import { AuthController } from './http/auth.controller.js';
import { SessionCookie } from './http/session-cookie.js';

@Module({
  imports: [MailModule],
  controllers: [AuthController],
  providers: [
    UserRepository,
    SessionRepository,
    AuthTokenRepository,
    TransactionRunner,
    { provide: PasswordHasher, useClass: Argon2PasswordHasher },
    SessionService,
    { provide: SessionAuthenticator, useExisting: SessionService },
    OneTimeTokenService,
    RegistrationService,
    LoginService,
    PasswordResetService,
    AdminSeedService,
    SessionCookie,
  ],
  exports: [SessionAuthenticator, AdminSeedService],
})
export class AuthModule {}
