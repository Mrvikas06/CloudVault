import { createFolderSchema } from '@cloudvault/shared';
import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { createFolderController } from './folder.controller.js';
import { drizzleFolderRepository } from './folder.repository.js';
import { createFolderService } from './folder.service.js';

export function createFolderRouter(
  folderService = createFolderService({ folderRepo: drizzleFolderRepository }),
): Router {
  const router = Router();
  const controller = createFolderController(folderService);

  router.use(requireAuth);

  router.post('/', validateRequest({ body: createFolderSchema }), controller.create);

  return router;
}

export const folderRouter: Router = createFolderRouter();
