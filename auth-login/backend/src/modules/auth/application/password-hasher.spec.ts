import { describe, expect, it } from 'vitest';
import { Argon2PasswordHasher } from './password-hasher.js';

describe('Argon2PasswordHasher', () => {
  const hasher = new Argon2PasswordHasher();

  it('hashes with argon2id and the parameters of the contract', async () => {
    const hash = await hasher.hash('correct horse battery');

    expect(hash.split('$')[1]).toBe('argon2id');
    expect(hash.split('$')[3]?.split(',').sort()).toEqual(['m=19456', 'p=1', 't=2']);
    await expect(hasher.verify(hash, 'correct horse battery')).resolves.toBe(true);
    await expect(hasher.verify(hash, 'wrong horse battery')).resolves.toBe(false);
  });

  it('answers false without a stored hash', async () => {
    await expect(hasher.verify(null, 'anything')).resolves.toBe(false);
  });
});
