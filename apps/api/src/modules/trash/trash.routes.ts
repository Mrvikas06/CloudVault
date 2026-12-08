import { trashActionSchema, trashResourceTypeSchema } from '@cloudvault/shared';
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { drizzleActivityRepository } from '../activity/activity.repository.js';
import { createActivityService } from '../activity/activity.service.js';
import { drizzleFolderRepository } from '../folders/folder.repository.js';
import { drizzleQuotaRepository } from '../quota/quota.repository.js';
import { createQuotaService } from '../quota/quota.service.js';
import { s3StorageService } from '../storage/storage.service.js';
import { drizzleUserRepository } from '../users/user.repository.js';
import { createTrashController } from './trash.controller.js';
import { drizzleTrashRepository } from './trash.repository.js';
import { createTrashService } from './trash.service.js';

const permanentDeleteParamsSchema = z.object({
  resourceType: trashResourceTypeSchema,
  id: z.string().uuid(),
});

export function createTrashRouter(
  trashService = createTrashService({
    trashRepo: drizzleTrashRepository,
    folderRepo: drizzleFolderRepository,
    storage: s3StorageService,
    quotaService: createQuotaService({
      quotaRepo: drizzleQuotaRepository,
      userRepo: drizzleUserRepository,
    }),
    activityService: createActivityService({ activityRepo: drizzleActivityRepository }),
  }),
): Router {
  const router = Router();
  const controller = createTrashController(trashService);

  router.use(requireAuth);
  router.get('/', controller.list);
  router.post('/delete', validateRequest({ body: trashActionSchema }), controller.softDelete);
  router.post('/restore', validateRequest({ body: trashActionSchema }), controller.restore);
  router.delete(
    '/:resourceType/:id',
    validateRequest({ params: permanentDeleteParamsSchema }),
    controller.permanentDelete,
  );
  router.delete('/', controller.emptyTrash);

  return router;
}

export const trashRouter: Router = createTrashRouter();
