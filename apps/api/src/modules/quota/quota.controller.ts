import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../../middleware/error-handler.js';
import type { QuotaService } from './quota.service.js';

export function createQuotaController(quotaService: QuotaService) {
  return {
    async getUsage(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        if (!req.user) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
        }
        const usage = await quotaService.getUsage(req.user.id);
        res.status(200).json(usage);
      } catch (err) {
        next(err);
      }
    },

    async getAnalytics(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        if (!req.user) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
        }
        const analytics = await quotaService.getAnalytics(req.user.id);
        res.status(200).json(analytics);
      } catch (err) {
        next(err);
      }
    },
  };
}
