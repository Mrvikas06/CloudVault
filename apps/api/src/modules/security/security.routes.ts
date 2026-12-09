import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { createAuthRateLimiter } from '../../middleware/rate-limit.js';
import { validateRequest } from '../../middleware/validate.js';
import { defaultEmailService } from '../email/email.service.js';
import {
  drizzleRefreshTokenRepository,
  type RefreshTokenRepository,
} from '../auth/auth.repository.js';
import { drizzleUserRepository } from '../users/user.repository.js';
import {
  type AccountLifecycleService,
  defaultAccountLifecycleService,
} from './account-lifecycle.service.js';
import {
  createAccountSecurityService,
  drizzleAccountSecurityRepository,
} from './account-security.service.js';
import { type ApiKeyService, defaultApiKeyService } from './api-keys.service.js';
import { createTotpService, drizzleTotpRepository, type TotpService } from './totp.service.js';

const verifyConfirmSchema = z.object({
  token: z.string().min(10),
});

const totpCodeSchema = z.object({
  code: z.string().min(6).max(32),
});

const sessionIdParamsSchema = z.object({
  id: z.string().uuid(),
});

const createApiKeySchema = z.object({
  name: z.string().trim().min(2).max(80),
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
  totpService: TotpService = createTotpService({
    totpRepo: drizzleTotpRepository,
    userRepo: drizzleUserRepository,
  }),
  refreshRepo: RefreshTokenRepository = drizzleRefreshTokenRepository,
  apiKeyService: ApiKeyService = defaultApiKeyService,
  lifecycleService: AccountLifecycleService = defaultAccountLifecycleService,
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

  router.get('/totp/status', requireAuth, async (req, res, next) => {
    try {
      const status = await totpService.getStatus(req.user!.id);
      res.status(200).json(status);
    } catch (err) {
      next(err);
    }
  });

  router.post('/totp/setup', requireAuth, limiter, async (req, res, next) => {
    try {
      const result = await totpService.setupTotp(req.user!.id);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/totp/enable',
    requireAuth,
    limiter,
    validateRequest({ body: totpCodeSchema }),
    async (req, res, next) => {
      try {
        const result = await totpService.enableTotp(
          req.user!.id,
          (req.body as { code: string }).code,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/totp/disable',
    requireAuth,
    limiter,
    validateRequest({ body: totpCodeSchema }),
    async (req, res, next) => {
      try {
        const result = await totpService.disableTotp(
          req.user!.id,
          (req.body as { code: string }).code,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post('/totp/recovery-codes', requireAuth, limiter, async (req, res, next) => {
    try {
      const status = await totpService.getStatus(req.user!.id);
      if (!status.enabled) {
        res.status(400).json({
          error: {
            code: 'TOTP_NOT_ENABLED',
            message: 'Enable 2FA before regenerating recovery codes',
          },
        });
        return;
      }
      const codes = await totpService.regenerateRecoveryCodes(req.user!.id);
      res.status(200).json({ recoveryCodes: codes });
    } catch (err) {
      next(err);
    }
  });

  router.get('/sessions', requireAuth, async (req, res, next) => {
    try {
      const records = refreshRepo.listActiveByUser
        ? await refreshRepo.listActiveByUser(req.user!.id)
        : [];
      res.status(200).json({
        sessions: records.map((s) => ({
          id: s.id,
          familyId: s.familyId,
          createdAt: s.createdAt.toISOString(),
          expiresAt: s.expiresAt.toISOString(),
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.delete(
    '/sessions/:id',
    requireAuth,
    validateRequest({ params: sessionIdParamsSchema }),
    async (req, res, next) => {
      try {
        const revoked = refreshRepo.revokeForUser
          ? await refreshRepo.revokeForUser(req.params.id as string, req.user!.id)
          : false;
        if (!revoked) {
          res.status(404).json({
            error: { code: 'SESSION_NOT_FOUND', message: 'Active session not found' },
          });
          return;
        }
        res.status(200).json({ revoked: true });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/api-keys', requireAuth, async (req, res, next) => {
    try {
      const result = await apiKeyService.listKeys(req.user!.id);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/api-keys',
    requireAuth,
    validateRequest({ body: createApiKeySchema }),
    async (req, res, next) => {
      try {
        const result = await apiKeyService.createKey(
          req.user!.id,
          (req.body as { name: string }).name,
        );
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.delete(
    '/api-keys/:id',
    requireAuth,
    validateRequest({ params: sessionIdParamsSchema }),
    async (req, res, next) => {
      try {
        const result = await apiKeyService.revokeKey(req.user!.id, req.params.id as string);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/account/export', requireAuth, async (req, res, next) => {
    try {
      const bundle = await lifecycleService.exportData(req.user!.id);
      res.setHeader('Content-Disposition', 'attachment; filename="cloudvault-export.json"');
      res.status(200).json(bundle);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/account', requireAuth, async (req, res, next) => {
    try {
      const result = await lifecycleService.deleteAccount(req.user!.id);
      res.clearCookie('cv_refresh_token');
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export const securityRouter: Router = createSecurityRouter();
