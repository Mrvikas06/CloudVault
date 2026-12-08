import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { drizzleUserRepository } from '../users/user.repository.js';
import { createQuotaController } from './quota.controller.js';
import { drizzleQuotaRepository } from './quota.repository.js';
import { createQuotaService } from './quota.service.js';

export function createQuotaRouter(
  quotaService = createQuotaService({
    quotaRepo: drizzleQuotaRepository,
    userRepo: drizzleUserRepository,
  }),
): Router {
  const router = Router();
  const controller = createQuotaController(quotaService);

  router.use(requireAuth);
  router.get('/', controller.getUsage);

  return router;
}

export const quotaRouter: Router = createQuotaRouter();
