import { searchQuerySchema } from '@cloudvault/shared';
import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../../middleware/error-handler.js';
import type { SearchService } from './search.service.js';

export function createSearchController(searchService: SearchService) {
  return {
    async search(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        if (!req.user) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
        }
        const parsed = searchQuerySchema.parse(req.query);
        const result = await searchService.search(req.user.id, parsed);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  };
}
