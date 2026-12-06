import { type AuthResponse, type LoginInput, type RegisterInput } from '@cloudvault/shared';
import { signAccessToken } from '../../lib/jwt.js';
import { hashPassword, verifyPassword } from '../../lib/password.js';
import { AppError } from '../../middleware/error-handler.js';
import { toPublicUser, type UserRepository } from '../users/user.repository.js';

export interface AuthServiceDeps {
  userRepo: UserRepository;
}

export function createAuthService({ userRepo }: AuthServiceDeps) {
  return {
    async register(input: RegisterInput): Promise<AuthResponse> {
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

      const user = toPublicUser(created);
      const accessToken = signAccessToken({ sub: user.id, email: user.email });
      return { user, accessToken };
    },

    async login(input: LoginInput): Promise<AuthResponse> {
      const record = await userRepo.findByEmail(input.email);
      if (!record) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
      }

      const valid = await verifyPassword(input.password, record.passwordHash);
      if (!valid) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
      }

      const user = toPublicUser(record);
      const accessToken = signAccessToken({ sub: user.id, email: user.email });
      return { user, accessToken };
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
