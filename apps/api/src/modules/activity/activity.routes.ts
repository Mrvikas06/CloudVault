import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { createActivityController } from './activity.controller.js';
import { drizzleActivityRepository } from './activity.repository.js';
import { createActivityService } from './activity.service.js';

export function createActivityRouter(
  activityService = createActivityService({
    activityRepo: drizzleActivityRepository,
  }),
): Router {
  const router = Router();
  const controller = createActivityController(activityService);

  router.get('/', requireAuth, controller.getFeed);

  return router;
}

export const activityRouter = createActivityRouter();
