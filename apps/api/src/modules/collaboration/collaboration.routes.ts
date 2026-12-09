import {
  collaboratorRoleSchema,
  createCommentSchema,
  shareWithUserSchema,
} from '@cloudvault/shared';
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { drizzleFileRepository } from '../files/file.repository.js';
import { drizzleFolderRepository } from '../folders/folder.repository.js';
import { drizzleUserRepository } from '../users/user.repository.js';
import { drizzleCollaborationRepository } from './collaboration.repository.js';
import { createCollaborationService } from './collaboration.service.js';

const shareIdParams = z.object({ id: z.string().uuid() });
const fileIdParams = z.object({ fileId: z.string().uuid() });
const roleBodySchema = z.object({ role: collaboratorRoleSchema });

export function createCollaborationRouter(
  collabService = createCollaborationService({
    collabRepo: drizzleCollaborationRepository,
    userRepo: drizzleUserRepository,
    fileRepo: drizzleFileRepository,
    folderRepo: drizzleFolderRepository,
  }),
): Router {
  const router = Router();
  router.use(requireAuth);

  router.get('/shared-with-me', async (req, res, next) => {
    try {
      const result = await collabService.listSharedWithMe(req.user!.id);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/share', validateRequest({ body: shareWithUserSchema }), async (req, res, next) => {
    try {
      const body = req.body as {
        recipientEmail: string;
        resourceType: 'file' | 'folder';
        resourceId: string;
        role: 'editor' | 'viewer';
      };
      const result = await collabService.shareWithUser(req.user!.id, body);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/share/:id/role',
    validateRequest({ params: shareIdParams, body: roleBodySchema }),
    async (req, res, next) => {
      try {
        const result = await collabService.updateShareRole(
          req.user!.id,
          req.params.id as string,
          (req.body as { role: 'editor' | 'viewer' }).role,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.delete(
    '/share/:id',
    validateRequest({ params: shareIdParams }),
    async (req, res, next) => {
      try {
        const result = await collabService.revokeUserShare(req.user!.id, req.params.id as string);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/files/:fileId/comments',
    validateRequest({ params: fileIdParams }),
    async (req, res, next) => {
      try {
        const result = await collabService.listComments(req.user!.id, req.params.fileId as string);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/files/:fileId/comments',
    validateRequest({ params: fileIdParams, body: createCommentSchema }),
    async (req, res, next) => {
      try {
        const result = await collabService.addComment(
          req.user!.id,
          req.params.fileId as string,
          (req.body as { body: string }).body,
        );
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export const collaborationRouter: Router = createCollaborationRouter();
