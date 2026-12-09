import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { type AdminService, defaultAdminService } from './admin.service.js';

const userIdParams = z.object({ id: z.string().uuid() });
const suspendBodySchema = z.object({ suspended: z.boolean() });
const quotaBodySchema = z.object({ quotaBytes: z.number().int().positive() });

export function createAdminRouter(adminService: AdminService = defaultAdminService): Router {
  const router = Router();
  router.use(requireAuth);

  router.get('/stats', async (req, res, next) => {
    try {
      const stats = await adminService.getDashboardStats(req.user!.id);
      res.status(200).json(stats);
    } catch (err) {
      next(err);
    }
  });

  router.get('/users', async (req, res, next) => {
    try {
      const result = await adminService.listUsers(req.user!.id);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/users/:id/suspend',
    validateRequest({ params: userIdParams, body: suspendBodySchema }),
    async (req, res, next) => {
      try {
        const result = await adminService.setUserSuspended(
          req.user!.id,
          req.params.id as string,
          (req.body as { suspended: boolean }).suspended,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.delete('/users/:id', validateRequest({ params: userIdParams }), async (req, res, next) => {
    try {
      const result = await adminService.deleteUser(req.user!.id, req.params.id as string);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/users/:id/quota',
    validateRequest({ params: userIdParams, body: quotaBodySchema }),
    async (req, res, next) => {
      try {
        const result = await adminService.updateUserQuota(
          req.user!.id,
          req.params.id as string,
          (req.body as { quotaBytes: number }).quotaBytes,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export const adminRouter: Router = createAdminRouter();
