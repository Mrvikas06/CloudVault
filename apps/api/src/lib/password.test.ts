import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password.js';

describe('password hashing', () => {
  it('hashes a password and verifies the matching plaintext', async () => {
    const hash = await hashPassword('SecurePass123');
    expect(hash).not.toBe('SecurePass123');
    expect(await verifyPassword('SecurePass123', hash)).toBe(true);
    expect(await verifyPassword('WrongPass123', hash)).toBe(false);
  });
});
