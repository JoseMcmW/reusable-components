import {
  acceptedResponseSchema,
  type AcceptedResponse,
  type AuthConfig,
  authConfigSchema,
  changeEmailSchema,
  type ChangeEmailInput,
  confirmEmailChangeSchema,
  type ConfirmEmailChangeInput,
  type CsrfResponse,
  csrfResponseSchema,
  emailOnlySchema,
  type EmailOnlyInput,
  loginSchema,
  type LoginInput,
  publicUserSchema,
  type PublicUser,
  registerSchema,
  type RegisterInput,
  resetPasswordSchema,
  type ResetPasswordInput,
  verifyEmailSchema,
  type VerifyEmailInput,
} from '@auth-login/contract';
import { Body, Controller, Get, Header, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ApiCookieAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { z } from 'zod';
import type { AuthenticatedUser } from '../../../common/auth/authenticated-user.js';
import { CookiesService } from '../../../common/cookies/cookies.service.js';
import { CsrfService } from '../../../common/csrf/csrf.service.js';
import { CurrentUser } from '../../../common/decorators/current-user.js';
import { Public } from '../../../common/decorators/public.js';
import { ApiCsrf, apiErrors } from '../../../common/openapi/api-docs.js';
import { zodResponse } from '../../../common/openapi/zod-openapi.js';
import { RateLimit, RATE_LIMITS } from '../../../common/rate-limit/rate-limit.js';
import { EmailChangeService } from '../application/email-change.service.js';
import { LoginService } from '../application/login.service.js';
import { PasswordResetService } from '../application/password-reset.service.js';
import { RegistrationService } from '../application/registration.service.js';
import { SessionService } from '../application/session.service.js';
import { SessionCookie } from './session-cookie.js';

const userResponseSchema = z.object({ user: publicUserSchema });
const ACCEPTED: AcceptedResponse = { status: 'accepted' };
const ACCEPTED_DOC = { status: 202, description: 'Same answer whether or not the account exists' };

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly registration: RegistrationService,
    private readonly login: LoginService,
    private readonly passwordReset: PasswordResetService,
    private readonly emailChange: EmailChangeService,
    private readonly sessions: SessionService,
    private readonly sessionCookie: SessionCookie,
    private readonly csrf: CsrfService,
    private readonly cookies: CookiesService,
  ) {}

  @Public()
  @Get('config')
  @zodResponse(authConfigSchema)
  config(): AuthConfig {
    return this.login.publicConfig();
  }

  @Public()
  @Get('csrf')
  @Header('Cache-Control', 'no-store')
  @zodResponse(csrfResponseSchema, { description: 'Also sets the csrf cookie' })
  csrfToken(@Req() request: Request, @Res({ passthrough: true }) response: Response): CsrfResponse {
    const csrfToken = this.csrf.issue(this.sessionCookie.read(request));
    this.cookies.set(response, 'csrf', csrfToken);
    return { csrfToken };
  }

  @Public()
  @Post('register')
  @HttpCode(202)
  @RateLimit(RATE_LIMITS.register)
  @ApiCsrf()
  @zodResponse(acceptedResponseSchema, ACCEPTED_DOC)
  @apiErrors('VALIDATION_ERROR', 'CSRF_INVALID', 'RATE_LIMITED')
  async register(@Body({ schema: registerSchema }) input: RegisterInput): Promise<AcceptedResponse> {
    await this.registration.register(input);
    return ACCEPTED;
  }

  @Public()
  @Post('email/verify')
  @HttpCode(204)
  @RateLimit(RATE_LIMITS.tokenUse)
  @ApiCsrf()
  @ApiNoContentResponse()
  @apiErrors('VALIDATION_ERROR', 'INVALID_OR_EXPIRED_TOKEN', 'INVALID_CREDENTIALS', 'CSRF_INVALID', 'RATE_LIMITED')
  async verifyEmail(@Body({ schema: verifyEmailSchema }) input: VerifyEmailInput): Promise<void> {
    await this.registration.verifyEmail(input);
  }

  @Public()
  @Post('email/resend')
  @HttpCode(202)
  @RateLimit(RATE_LIMITS.emailRequest)
  @ApiCsrf()
  @zodResponse(acceptedResponseSchema, ACCEPTED_DOC)
  @apiErrors('VALIDATION_ERROR', 'CSRF_INVALID', 'RATE_LIMITED')
  resendVerification(@Body({ schema: emailOnlySchema }) { email }: EmailOnlyInput): AcceptedResponse {
    this.registration.resendVerification(email);
    return ACCEPTED;
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @RateLimit(RATE_LIMITS.login)
  @ApiCsrf()
  @zodResponse(userResponseSchema, {
    description: 'Sets the session cookie, revoking the one sent, and clears the csrf cookie',
  })
  @apiErrors('VALIDATION_ERROR', 'INVALID_CREDENTIALS', 'EMAIL_NOT_VERIFIED', 'CSRF_INVALID', 'RATE_LIMITED')
  async signIn(
    @Body({ schema: loginSchema }) input: LoginInput,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ user: PublicUser }> {
    const { user, sessionToken } = await this.login.execute(input, this.sessionCookie.read(request));
    this.sessionCookie.start(response, sessionToken);
    return { user };
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  @ApiCsrf()
  @ApiNoContentResponse({ description: 'Idempotent; clears the session and csrf cookies' })
  @apiErrors('CSRF_INVALID')
  async signOut(@Req() request: Request, @Res({ passthrough: true }) response: Response): Promise<void> {
    const token = this.sessionCookie.read(request);
    if (token) await this.sessions.revoke(token);
    this.sessionCookie.end(response);
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  @ApiCookieAuth()
  @zodResponse(userResponseSchema)
  @apiErrors('UNAUTHENTICATED')
  async me(@CurrentUser() current: AuthenticatedUser): Promise<{ user: PublicUser }> {
    return { user: await this.sessions.currentUser(current.id) };
  }

  @Public()
  @Post('password/forgot')
  @HttpCode(202)
  @RateLimit(RATE_LIMITS.emailRequest)
  @ApiCsrf()
  @zodResponse(acceptedResponseSchema, ACCEPTED_DOC)
  @apiErrors('VALIDATION_ERROR', 'CSRF_INVALID', 'RATE_LIMITED')
  forgotPassword(@Body({ schema: emailOnlySchema }) { email }: EmailOnlyInput): AcceptedResponse {
    this.passwordReset.requestReset(email);
    return ACCEPTED;
  }

  @Public()
  @Post('password/reset')
  @HttpCode(204)
  @RateLimit(RATE_LIMITS.tokenUse)
  @ApiCsrf()
  @ApiNoContentResponse({ description: 'Ends every session of the user' })
  @apiErrors('VALIDATION_ERROR', 'INVALID_OR_EXPIRED_TOKEN', 'CSRF_INVALID', 'RATE_LIMITED')
  async resetPassword(@Body({ schema: resetPasswordSchema }) input: ResetPasswordInput): Promise<void> {
    await this.passwordReset.reset(input);
  }

  @Post('email/change')
  @HttpCode(202)
  @RateLimit(RATE_LIMITS.emailChange)
  @ApiCookieAuth()
  @ApiCsrf()
  @zodResponse(acceptedResponseSchema, {
    status: 202,
    description: 'Same answer whether or not the new email already has an account',
  })
  @apiErrors('VALIDATION_ERROR', 'UNAUTHENTICATED', 'INVALID_CREDENTIALS', 'FORBIDDEN', 'CSRF_INVALID', 'RATE_LIMITED')
  async changeEmail(
    @CurrentUser() current: AuthenticatedUser,
    @Body({ schema: changeEmailSchema }) input: ChangeEmailInput,
  ): Promise<AcceptedResponse> {
    await this.emailChange.request(current.id, input);
    return ACCEPTED;
  }

  /** Public: the link sent to the new address and the password of the account are the proof. */
  @Public()
  @Post('email/change/confirm')
  @HttpCode(204)
  @RateLimit(RATE_LIMITS.tokenUse)
  @ApiCsrf()
  @ApiNoContentResponse({ description: 'Ends the other sessions of the user; the one sent, if hers, stays' })
  @apiErrors('VALIDATION_ERROR', 'INVALID_OR_EXPIRED_TOKEN', 'INVALID_CREDENTIALS', 'CSRF_INVALID', 'RATE_LIMITED')
  async confirmEmailChange(
    @Body({ schema: confirmEmailChangeSchema }) input: ConfirmEmailChangeInput,
    @Req() request: Request,
  ): Promise<void> {
    await this.emailChange.confirm(input, this.sessionCookie.read(request));
  }
}
