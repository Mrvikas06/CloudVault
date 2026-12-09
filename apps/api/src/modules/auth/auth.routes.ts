import { loginSchema, registerSchema } from '@cloudvault/shared';
import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { type AuthRateLimitOptions, createAuthRateLimiter } from '../../middleware/rate-limit.js';
import { validateRequest } from '../../middleware/validate.js';
import { createTotpService, drizzleTotpRepository } from '../security/totp.service.js';
import { drizzleUserRepository } from '../users/user.repository.js';
import { createAuthController } from './auth.controller.js';
import { drizzleRefreshTokenRepository } from './auth.repository.js';
import { createAuthService } from './auth.service.js';

export function createAuthRouter(
  authService = createAuthService({
    userRepo: drizzleUserRepository,
    refreshRepo: drizzleRefreshTokenRepository,
    totpService: createTotpService({
      totpRepo: drizzleTotpRepository,
      userRepo: drizzleUserRepository,
    }),
  }),
  rateLimitOptions?: AuthRateLimitOptions,
): Router {
  const router = Router();
  const controller = createAuthController(authService);
  const authRateLimiter = createAuthRateLimiter(rateLimitOptions);

  router.post(
    '/register',
    authRateLimiter,
    validateRequest({ body: registerSchema }),
    controller.register,
  );
  router.post('/login', authRateLimiter, validateRequest({ body: loginSchema }), controller.login);
  router.post('/refresh', authRateLimiter, controller.refresh);
  router.post('/logout', controller.logout);
  router.get('/me', requireAuth, controller.me);

  return router;
}

export const authRouter: Router = createAuthRouter();
