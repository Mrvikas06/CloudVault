import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { createSearchController } from './search.controller.js';
import { drizzleSearchRepository } from './search.repository.js';
import { createSearchService } from './search.service.js';

export function createSearchRouter(
  searchService = createSearchService({ searchRepo: drizzleSearchRepository }),
): Router {
  const router = Router();
  const controller = createSearchController(searchService);

  router.use(requireAuth);
  router.get('/', controller.search);

  return router;
}

export const searchRouter: Router = createSearchRouter();
