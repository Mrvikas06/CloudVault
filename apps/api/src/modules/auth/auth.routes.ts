import { loginSchema, registerSchema } from '@cloudvault/shared';
import { Router } from 'express';
import { validateRequest } from '../../middleware/validate.js';
import { drizzleUserRepository } from '../users/user.repository.js';
import { createAuthController } from './auth.controller.js';
import { createAuthService } from './auth.service.js';

export function createAuthRouter(
  authService = createAuthService({ userRepo: drizzleUserRepository }),
): Router {
  const router = Router();
  const controller = createAuthController(authService);

  router.post('/register', validateRequest({ body: registerSchema }), controller.register);
  router.post('/login', validateRequest({ body: loginSchema }), controller.login);

  return router;
}

export const authRouter: Router = createAuthRouter();
