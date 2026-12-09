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

const passwordResetRequestSchema = z.object({
  email: z.string().email(),
});

const passwordResetConfirmSchema = z.object({
  token: z.string().min(10),
  newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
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

  router.post(
    '/password-reset/request',
    limiter,
    validateRequest({ body: passwordResetRequestSchema }),
    async (req, res, next) => {
      try {
        const result = await accountSecurityService.requestPasswordReset(
          (req.body as { email: string }).email,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/password-reset/confirm',
    limiter,
    validateRequest({ body: passwordResetConfirmSchema }),
    async (req, res, next) => {
      try {
        const { token, newPassword } = req.body as { token: string; newPassword: string };
        const result = await accountSecurityService.resetPassword(token, newPassword);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export const securityRouter: Router = createSecurityRouter();
