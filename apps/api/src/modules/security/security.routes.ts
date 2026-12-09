import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { createAuthRateLimiter } from '../../middleware/rate-limit.js';
import { validateRequest } from '../../middleware/validate.js';
import { defaultEmailService } from '../email/email.service.js';
import { drizzleUserRepository } from '../users/user.repository.js';
import {
  createAccountSecurityService,
  drizzleAccountSecurityRepository,
} from './account-security.service.js';

const verifyConfirmSchema = z.object({
  token: z.string().min(10),
});

export function createSecurityRouter(
  accountSecurityService = createAccountSecurityService({
    securityRepo: drizzleAccountSecurityRepository,
    userRepo: drizzleUserRepository,
    emailService: defaultEmailService,
  }),
): Router {
  const router = Router();
  const limiter = createAuthRateLimiter();

  router.post('/verify-email/request', requireAuth, limiter, async (req, res, next) => {
    try {
      const result = await accountSecurityService.requestEmailVerification(req.user!.id);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/verify-email/confirm',
    limiter,
    validateRequest({ body: verifyConfirmSchema }),
    async (req, res, next) => {
      try {
        const result = await accountSecurityService.verifyEmailToken(
          (req.body as { token: string }).token,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export const securityRouter: Router = createSecurityRouter();
