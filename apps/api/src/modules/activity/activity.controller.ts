import { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { AppError } from '../../middleware/error-handler.js';
import { type ActivityService } from './activity.service.js';

const activityFeedQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export function createActivityController(activityService: ActivityService) {
  return {
    async getFeed(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        if (!req.user) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
        }

        const parsed = activityFeedQuerySchema.safeParse(req.query);
        if (!parsed.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Invalid activity query parameters');
        }

        const feed = await activityService.listFeed(req.user.id, parsed.data.limit);
        res.status(200).json(feed);
      } catch (err) {
        next(err);
      }
    },
  };
}
