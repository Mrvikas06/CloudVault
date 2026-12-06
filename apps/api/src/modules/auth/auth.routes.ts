import { loginSchema, registerSchema } from '@cloudvault/shared';
import { Router } from 'express';
import { validateRequest } from '../../middleware/validate.js';
import { drizzleUserRepository } from '../users/user.repository.js';
import { createAuthController } from './auth.controller.js';
import { drizzleRefreshTokenRepository } from './auth.repository.js';
import { createAuthService } from './auth.service.js';

export function createAuthRouter(
  authService = createAuthService({
    userRepo: drizzleUserRepository,
    refreshRepo: drizzleRefreshTokenRepository,
  }),
): Router {
  const router = Router();
  const controller = createAuthController(authService);

  router.post('/register', validateRequest({ body: registerSchema }), controller.register);
  router.post('/login', validateRequest({ body: loginSchema }), controller.login);
  router.post('/refresh', controller.refresh);
  router.post('/logout', controller.logout);

  return router;
}

export const authRouter: Router = createAuthRouter();
