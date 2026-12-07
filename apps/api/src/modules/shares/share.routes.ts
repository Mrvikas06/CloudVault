import { createShareSchema } from '@cloudvault/shared';
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { drizzleFileRepository } from '../files/file.repository.js';
import { drizzleFolderRepository } from '../folders/folder.repository.js';
import { createShareController } from './share.controller.js';
import { drizzleShareRepository } from './share.repository.js';
import { createShareService } from './share.service.js';

const shareIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export function createShareRouter(
  shareService = createShareService({
    shareRepo: drizzleShareRepository,
    fileRepo: drizzleFileRepository,
    folderRepo: drizzleFolderRepository,
  }),
): Router {
  const router = Router();
  const controller = createShareController(shareService);

  router.get('/', requireAuth, controller.list);
  router.post('/', requireAuth, validateRequest({ body: createShareSchema }), controller.create);
  router.post(
    '/:id/revoke',
    requireAuth,
    validateRequest({ params: shareIdParamsSchema }),
    controller.revoke,
  );
  router.get('/public/:token', controller.getPublic);

  return router;
}

export const shareRouter: Router = createShareRouter();
