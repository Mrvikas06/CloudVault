import { assignTagSchema, createTagSchema } from '@cloudvault/shared';
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { drizzleFileRepository } from '../files/file.repository.js';
import { createTagController } from './tag.controller.js';
import { drizzleTagRepository } from './tag.repository.js';
import { createTagService } from './tag.service.js';

const tagIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export function createTagRouter(
  tagService = createTagService({
    tagRepo: drizzleTagRepository,
    fileRepo: drizzleFileRepository,
  }),
): Router {
  const router = Router();
  const controller = createTagController(tagService);

  router.use(requireAuth);

  router.get('/', controller.list);
  router.post('/', validateRequest({ body: createTagSchema }), controller.create);
  router.post('/assign', validateRequest({ body: assignTagSchema }), controller.assign);
  router.delete('/assign', validateRequest({ body: assignTagSchema }), controller.unassign);
  router.get('/:id/files', validateRequest({ params: tagIdParamsSchema }), controller.listFiles);

  return router;
}

export const tagRouter: Router = createTagRouter();
