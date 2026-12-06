import bcrypt from 'bcryptjs';
import { config } from '../config/index.js';

export async function hashPassword(plainText: string): Promise<string> {
  return bcrypt.hash(plainText, config.auth.bcryptRounds);
}

export async function verifyPassword(plainText: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plainText, hash);
}
