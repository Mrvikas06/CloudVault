import { createFolderSchema, moveItemsSchema, renameItemSchema } from '@cloudvault/shared';
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { drizzleActivityRepository } from '../activity/activity.repository.js';
import { createActivityService } from '../activity/activity.service.js';
import { drizzleFileRepository } from '../files/file.repository.js';
import { createZipService, type ZipService } from '../files/zip.service.js';
import { drizzleQuotaRepository } from '../quota/quota.repository.js';
import { createQuotaService } from '../quota/quota.service.js';
import { s3StorageService } from '../storage/storage.service.js';
import { drizzleUserRepository } from '../users/user.repository.js';
import { createFolderController } from './folder.controller.js';
import { drizzleFolderRepository } from './folder.repository.js';
import { createFolderService } from './folder.service.js';

const folderIdParamsSchema = z.object({
  id: z.string().uuid(),
});

const contentsQuerySchema = z.object({
  folderId: z.string().uuid().optional(),
});

const copyFolderSchema = z.object({
  targetParentId: z.string().uuid().nullable().optional(),
});

export function createFolderRouter(
  folderService = createFolderService({
    folderRepo: drizzleFolderRepository,
    fileRepo: drizzleFileRepository,
    activityService: createActivityService({ activityRepo: drizzleActivityRepository }),
    storage: s3StorageService,
    quotaService: createQuotaService({
      quotaRepo: drizzleQuotaRepository,
      userRepo: drizzleUserRepository,
    }),
  }),
  zipService: ZipService = createZipService({
    fileRepo: drizzleFileRepository,
    folderRepo: drizzleFolderRepository,
    storage: s3StorageService,
  }),
): Router {
  const router = Router();
  const controller = createFolderController(folderService, zipService);

  router.use(requireAuth);

  router.get('/tree', controller.listTree);
  router.get('/contents', validateRequest({ query: contentsQuerySchema }), controller.getContents);
  router.get(
    '/:id/contents',
    validateRequest({ params: folderIdParamsSchema }),
    controller.getContents,
  );
  router.get('/:id/path', validateRequest({ params: folderIdParamsSchema }), controller.getPath);
  router.get('/:id/zip', validateRequest({ params: folderIdParamsSchema }), controller.downloadZip);
  router.post('/', validateRequest({ body: createFolderSchema }), controller.create);
  router.post('/move', validateRequest({ body: moveItemsSchema }), controller.move);
  router.post(
    '/:id/copy',
    validateRequest({ params: folderIdParamsSchema, body: copyFolderSchema }),
    controller.copy,
  );
  router.patch(
    '/:id/rename',
    validateRequest({ params: folderIdParamsSchema, body: renameItemSchema }),
    controller.rename,
  );

  return router;
}

export const folderRouter: Router = createFolderRouter();
