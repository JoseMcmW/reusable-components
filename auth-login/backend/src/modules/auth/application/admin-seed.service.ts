import { emailSchema, passwordSchema } from '@auth-login/contract';
import { Injectable } from '@nestjs/common';
import { UserRepository } from '../data/user.repository.js';
import { PasswordHasher } from './password-hasher.js';

export interface AdminSeedResult {
  outcome: 'created' | 'promoted' | 'unchanged';
  /** false: the account must still prove control of the mailbox before it can sign in. */
  emailVerified: boolean;
}

/** Creates the first administrator. Idempotent. */
@Injectable()
export class AdminSeedService {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
  ) {}

  async ensureAdmin(rawEmail: string, rawPassword: string): Promise<AdminSeedResult> {
    const email = emailSchema.parse(rawEmail);
    let user = await this.users.findByEmail(email);
    if (!user) {
      const passwordHash = await this.hasher.hash(passwordSchema.parse(rawPassword));
      const created = await this.users.create({ email, passwordHash, emailVerifiedAt: new Date(), role: 'admin' });
      if (created) return { outcome: 'created', emailVerified: true };
      user = await this.users.findByEmail(email);
      if (!user) throw new Error('The account disappeared while seeding; run the seed again');
    }
    const emailVerified = user.emailVerifiedAt !== null;
    if (user.role === 'admin') return { outcome: 'unchanged', emailVerified };
    // Promotion changes the role only: never the password nor the verification state
    await this.users.setRole(user.id, 'admin');
    return { outcome: 'promoted', emailVerified };
  }
}
