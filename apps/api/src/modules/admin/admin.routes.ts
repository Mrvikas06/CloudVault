import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { type AdminService, defaultAdminService } from './admin.service.js';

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

  return router;
}

export const adminRouter: Router = createAdminRouter();
