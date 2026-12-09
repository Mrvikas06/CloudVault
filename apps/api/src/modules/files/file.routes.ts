import {
  colorLabelSchema,
  confirmUploadSchema,
  multipartAbortSchema,
  multipartCompleteSchema,
  multipartInitSchema,
  multipartPartUrlSchema,
  presignUploadSchema,
  renameItemSchema,
} from '@cloudvault/shared';
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import {
  type AuthRateLimitOptions,
  createUploadAbuseRateLimiter,
} from '../../middleware/rate-limit.js';
import { validateRequest } from '../../middleware/validate.js';
import { drizzleActivityRepository } from '../activity/activity.repository.js';
import { createActivityService } from '../activity/activity.service.js';
import { drizzleFolderRepository } from '../folders/folder.repository.js';
import { drizzleQuotaRepository } from '../quota/quota.repository.js';
import { createQuotaService } from '../quota/quota.service.js';
import { s3StorageService } from '../storage/storage.service.js';
import { drizzleUserRepository } from '../users/user.repository.js';
import { createFileController } from './file.controller.js';
import { drizzleFileRepository } from './file.repository.js';
import { createFileService } from './file.service.js';
import { createZipService, type ZipService } from './zip.service.js';

const fileIdParamsSchema = z.object({
  id: z.string().uuid(),
});

const starFileSchema = z.object({
  isStarred: z.boolean(),
});

const colorLabelBodySchema = z.object({
  colorLabel: colorLabelSchema,
});

const zipDownloadSchema = z
  .object({
    fileIds: z.array(z.string().uuid()).optional(),
    folderIds: z.array(z.string().uuid()).optional(),
  })
  .refine(
    (d) => (d.fileIds?.length ?? 0) + (d.folderIds?.length ?? 0) > 0,
    'At least one file or folder is required',
  );

const copyFileSchema = z.object({
  folderId: z.string().uuid().nullable().optional(),
});

const checkDuplicatesSchema = z.object({
  contentHash: z.string().regex(/^[a-f0-9]{64}$/i, 'Invalid SHA-256 hash'),
});

export function createFileRouter(
  fileService = createFileService({
    fileRepo: drizzleFileRepository,
    userRepo: drizzleUserRepository,
    storage: s3StorageService,
    folderRepo: drizzleFolderRepository,
    quotaService: createQuotaService({
      quotaRepo: drizzleQuotaRepository,
      userRepo: drizzleUserRepository,
    }),
    activityService: createActivityService({ activityRepo: drizzleActivityRepository }),
  }),
  rateLimitOptions?: AuthRateLimitOptions,
  zipService: ZipService = createZipService({
    fileRepo: drizzleFileRepository,
    folderRepo: drizzleFolderRepository,
    storage: s3StorageService,
  }),
): Router {
  const router = Router();
  const controller = createFileController(fileService, zipService);
  const uploadRateLimiter = createUploadAbuseRateLimiter(rateLimitOptions);

  router.use(requireAuth);

  router.get('/', controller.list);
  router.get('/starred', controller.listStarred);
  router.get('/recent', controller.listRecent);
  router.post(
    '/duplicates/check',
    validateRequest({ body: checkDuplicatesSchema }),
    controller.checkDuplicates,
  );
  router.post('/zip', validateRequest({ body: zipDownloadSchema }), controller.downloadZip);
  router.post(
    '/presign',
    uploadRateLimiter,
    validateRequest({ body: presignUploadSchema }),
    controller.presignUpload,
  );
  router.post('/confirm', validateRequest({ body: confirmUploadSchema }), controller.confirmUpload);
  router.post(
    '/multipart/init',
    uploadRateLimiter,
    validateRequest({ body: multipartInitSchema }),
    controller.initMultipart,
  );
  router.post(
    '/multipart/part-url',
    validateRequest({ body: multipartPartUrlSchema }),
    controller.getMultipartPartUrl,
  );
  router.post(
    '/multipart/complete',
    validateRequest({ body: multipartCompleteSchema }),
    controller.completeMultipart,
  );
  router.post(
    '/multipart/abort',
    validateRequest({ body: multipartAbortSchema }),
    controller.abortMultipart,
  );
  router.get(
    '/:id/download',
    validateRequest({ params: fileIdParamsSchema }),
    controller.presignDownload,
  );
  router.get(
    '/:id/preview',
    validateRequest({ params: fileIdParamsSchema }),
    controller.presignPreview,
  );
  router.get(
    '/:id/thumbnail',
    validateRequest({ params: fileIdParamsSchema }),
    controller.presignThumbnail,
  );
  router.patch(
    '/:id/rename',
    validateRequest({ params: fileIdParamsSchema, body: renameItemSchema }),
    controller.rename,
  );
  router.patch(
    '/:id/star',
    validateRequest({ params: fileIdParamsSchema, body: starFileSchema }),
    controller.setStarred,
  );
  router.patch(
    '/:id/label',
    validateRequest({ params: fileIdParamsSchema, body: colorLabelBodySchema }),
    controller.setColorLabel,
  );
  router.post(
    '/:id/copy',
    validateRequest({ params: fileIdParamsSchema, body: copyFileSchema }),
    controller.duplicate,
  );

  return router;
}

export const fileRouter: Router = createFileRouter();
