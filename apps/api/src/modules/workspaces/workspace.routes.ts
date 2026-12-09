import { createWorkspaceSchema } from '@cloudvault/shared';
import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { drizzleWorkspaceRepository } from './workspace.repository.js';
import { createWorkspaceService } from './workspace.service.js';

export function createWorkspaceRouter(
  workspaceService = createWorkspaceService({
    workspaceRepo: drizzleWorkspaceRepository,
  }),
): Router {
  const router = Router();
  router.use(requireAuth);

  router.get('/', async (req, res, next) => {
    try {
      const result = await workspaceService.listWorkspaces(req.user!.id);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', validateRequest({ body: createWorkspaceSchema }), async (req, res, next) => {
    try {
      const result = await workspaceService.createWorkspace(
        req.user!.id,
        (req.body as { name: string }).name,
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export const workspaceRouter: Router = createWorkspaceRouter();
