import { createShareSchema, verifySharePasswordSchema } from '@cloudvault/shared';
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error-handler.js';
import {
  type AuthRateLimitOptions,
  createPublicShareRateLimiter,
} from '../../middleware/rate-limit.js';
import { validateRequest } from '../../middleware/validate.js';
import { drizzleActivityRepository } from '../activity/activity.repository.js';
import { createActivityService } from '../activity/activity.service.js';
import { drizzleFileRepository } from '../files/file.repository.js';
import { drizzleFolderRepository } from '../folders/folder.repository.js';
import { s3StorageService } from '../storage/storage.service.js';
import { createShareController } from './share.controller.js';
import { drizzleShareRepository } from './share.repository.js';
import { createShareService } from './share.service.js';

const shareIdParamsSchema = z.object({
  id: z.string().uuid(),
});

const defaultActivityService = createActivityService({
  activityRepo: drizzleActivityRepository,
});

async function resolveShareResourceName(
  ownerId: string,
  resourceType: 'file' | 'folder',
  resourceId: string,
): Promise<string> {
  if (resourceType === 'file') {
    const file = await drizzleFileRepository.findByIdForOwner(resourceId, ownerId);
    return file?.name ?? 'Shared file';
  }
  const folder = await drizzleFolderRepository.findByIdForOwner(resourceId, ownerId);
  return folder?.name ?? 'Shared folder';
}

export function createShareRouter(
  shareService = createShareService({
    shareRepo: drizzleShareRepository,
    fileRepo: drizzleFileRepository,
    folderRepo: drizzleFolderRepository,
    storage: s3StorageService,
    audit: {
      onShareCreated: async (event) => {
        const resourceName = await resolveShareResourceName(
          event.ownerId,
          event.resourceType,
          event.resourceId,
        );
        await defaultActivityService.record({
          userId: event.ownerId,
          action: 'share',
          resourceType: event.resourceType,
          resourceId: event.resourceId,
          resourceName,
          metadata: { shareId: event.shareId },
        });
      },
      onShareRevoked: async (event) => {
        const resourceName = await resolveShareResourceName(
          event.ownerId,
          event.resourceType,
          event.resourceId,
        );
        await defaultActivityService.record({
          userId: event.ownerId,
          action: 'revoke_share',
          resourceType: event.resourceType,
          resourceId: event.resourceId,
          resourceName,
          metadata: { shareId: event.shareId },
        });
      },
    },
  }),
  rateLimitOptions?: AuthRateLimitOptions,
): Router {
  const router = Router();
  const controller = createShareController(shareService);
  const publicRateLimiter = createPublicShareRateLimiter(rateLimitOptions);

  router.get('/', requireAuth, controller.list);
  router.post('/', requireAuth, validateRequest({ body: createShareSchema }), controller.create);
  router.post(
    '/:id/revoke',
    requireAuth,
    validateRequest({ params: shareIdParamsSchema }),
    controller.revoke,
  );
  router.get('/public/:token', publicRateLimiter, controller.getPublic);
  router.post(
    '/public/:token/verify',
    publicRateLimiter,
    validateRequest({ body: verifySharePasswordSchema }),
    controller.verifyPassword,
  );
  router.get('/public/:token/download', publicRateLimiter, controller.downloadPublic);
  router.all('/public/:token/*rest', (req, _res, next) => {
    if (req.method !== 'GET' && req.method !== 'POST') {
      next(new AppError(403, 'VIEWER_ONLY_SHARE', 'Public share links are read-only'));
      return;
    }
    next();
  });

  return router;
}

export const shareRouter: Router = createShareRouter();
