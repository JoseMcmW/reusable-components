import { Injectable, type OnModuleInit } from '@nestjs/common';
import argon2 from 'argon2';
import { randomToken } from '../../../common/crypto/tokens.js';

export abstract class PasswordHasher {
  abstract hash(password: string): Promise<string>;
  /** With a null hash (no user, or no password) it spends the same time and answers false. */
  abstract verify(hash: string | null, password: string): Promise<boolean>;
}

/** argon2id with the OWASP parameters of the contract. */
const OPTIONS = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

@Injectable()
export class Argon2PasswordHasher extends PasswordHasher implements OnModuleInit {
  private decoy: Promise<string> | undefined;

  /** Computed up front so that the first unknown email does not take longer than the others. */
  async onModuleInit(): Promise<void> {
    await this.decoyHash();
  }

  hash(password: string): Promise<string> {
    return argon2.hash(password, OPTIONS);
  }

  async verify(hash: string | null, password: string): Promise<boolean> {
    const matches = await argon2.verify(hash ?? (await this.decoyHash()), password);
    return hash !== null && matches;
  }

  private decoyHash(): Promise<string> {
    this.decoy ??= this.hash(randomToken());
    return this.decoy;
  }
}
