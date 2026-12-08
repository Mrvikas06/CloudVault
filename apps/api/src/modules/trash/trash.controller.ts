import type { TrashActionInput, TrashResourceType } from '@cloudvault/shared';
import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../../middleware/error-handler.js';
import type { TrashService } from './trash.service.js';

function getUserId(req: Request): string {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.user.id;
}

export function createTrashController(trashService: TrashService) {
  return {
    async list(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await trashService.listTrash(getUserId(req));
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async softDelete(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await trashService.softDelete(getUserId(req), req.body as TrashActionInput);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async restore(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await trashService.restore(getUserId(req), req.body as TrashActionInput);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async permanentDelete(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await trashService.permanentDelete(
          getUserId(req),
          req.params.resourceType as TrashResourceType,
          req.params.id as string,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async emptyTrash(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await trashService.emptyTrash(getUserId(req));
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  };
}
