import type { CreateFolderInput } from '@cloudvault/shared';
import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../../middleware/error-handler.js';
import type { FolderService } from './folder.service.js';

function getUserId(req: Request): string {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.user.id;
}

export function createFolderController(folderService: FolderService) {
  return {
    async create(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await folderService.createFolder(
          getUserId(req),
          req.body as CreateFolderInput,
        );
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },
  };
}
