import { type LoginInput, type RegisterInput, type User } from '@cloudvault/shared';
import { hashPassword, verifyPassword } from '../../lib/password.js';
import { AppError } from '../../middleware/error-handler.js';
import { toPublicUser, type UserRepository } from '../users/user.repository.js';

export interface AuthServiceDeps {
  userRepo: UserRepository;
}

export function createAuthService({ userRepo }: AuthServiceDeps) {
  return {
    async register(input: RegisterInput): Promise<{ user: User }> {
      const existing = await userRepo.findByEmail(input.email);
      if (existing) {
        throw new AppError(
          409,
          'EMAIL_ALREADY_EXISTS',
          'An account with this email already exists',
        );
      }

      const passwordHash = await hashPassword(input.password);
      const created = await userRepo.create({
        email: input.email,
        name: input.name,
        passwordHash,
      });

      return { user: toPublicUser(created) };
    },

    async login(input: LoginInput): Promise<{ user: User }> {
      const user = await userRepo.findByEmail(input.email);
      if (!user) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
      }

      const valid = await verifyPassword(input.password, user.passwordHash);
      if (!valid) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
      }

      return { user: toPublicUser(user) };
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
