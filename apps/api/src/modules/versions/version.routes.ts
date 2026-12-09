import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { drizzleFileRepository } from '../files/file.repository.js';
import { drizzleQuotaRepository } from '../quota/quota.repository.js';
import { createQuotaService } from '../quota/quota.service.js';
import { s3StorageService } from '../storage/storage.service.js';
import { drizzleUserRepository } from '../users/user.repository.js';
import { createVersionController } from './version.controller.js';
import { drizzleFileVersionRepository } from './version.repository.js';
import { createVersionService } from './version.service.js';

const fileIdParamsSchema = z.object({
  fileId: z.string().uuid(),
});

const restoreParamsSchema = z.object({
  fileId: z.string().uuid(),
  versionId: z.string().uuid(),
});

const presignVersionSchema = z.object({
  mimeType: z.string().min(1).max(150),
  sizeBytes: z.number().int().positive(),
});

const confirmVersionSchema = z.object({
  storageKey: z.string().min(1),
  mimeType: z.string().min(1).max(150),
  contentHash: z
    .string()
    .regex(/^[a-f0-9]{64}$/i)
    .nullable()
    .optional(),
});

export function createVersionRouter(
  versionService = createVersionService({
    versionRepo: drizzleFileVersionRepository,
    fileRepo: drizzleFileRepository,
    userRepo: drizzleUserRepository,
    storage: s3StorageService,
    quotaService: createQuotaService({
      quotaRepo: drizzleQuotaRepository,
      userRepo: drizzleUserRepository,
    }),
  }),
): Router {
  const router = Router();
  const controller = createVersionController(versionService);

  router.use(requireAuth);

  router.get('/:fileId', validateRequest({ params: fileIdParamsSchema }), controller.history);
  router.post(
    '/:fileId/presign',
    validateRequest({ params: fileIdParamsSchema, body: presignVersionSchema }),
    controller.presign,
  );
  router.post(
    '/:fileId/confirm',
    validateRequest({ params: fileIdParamsSchema, body: confirmVersionSchema }),
    controller.confirm,
  );
  router.post(
    '/:fileId/restore/:versionId',
    validateRequest({ params: restoreParamsSchema }),
    controller.restore,
  );

  return router;
}

export const versionRouter: Router = createVersionRouter();
