import { emailSchema } from '@auth-login/contract';
import { type ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard, type ThrottlerLimitDetail } from '@nestjs/throttler';
import type { Response } from 'express';
import { AppError } from '../errors/app-error.js';

@Injectable()
export class RateLimitGuard extends ThrottlerGuard {
  protected override async throwThrottlingException(
    context: ExecutionContext,
    detail: ThrottlerLimitDetail,
  ): Promise<void> {
    const response = context.switchToHttp().getResponse<Response>();
    response.setHeader('Retry-After', Math.max(1, detail.timeToBlockExpire));
    throw new AppError('RATE_LIMITED');
  }
}

/**
 * The email is normalized like the contract does, so that changing its case does not open a new bucket.
 * Guards run before validation: an unusable email shares one bucket per address.
 */
export function emailOfBody(body: unknown): string {
  const parsed = emailSchema.safeParse((body as { email?: unknown } | undefined)?.email);
  return parsed.success ? parsed.data : '';
}
