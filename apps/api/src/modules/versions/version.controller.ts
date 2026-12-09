import { type NextFunction, type Request, type Response } from 'express';
import { AppError } from '../../middleware/error-handler.js';
import { type VersionService } from './version.service.js';

function getUserId(req: Request): string {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.user.id;
}

export function createVersionController(versionService: VersionService) {
  return {
    async presign(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await versionService.presignNewVersion(
          getUserId(req),
          req.params.fileId as string,
          req.body as { mimeType: string; sizeBytes: number },
        );
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },

    async confirm(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await versionService.confirmNewVersion(
          getUserId(req),
          req.params.fileId as string,
          req.body as { storageKey: string; mimeType: string; contentHash?: string | null },
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async history(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await versionService.listHistory(
          getUserId(req),
          req.params.fileId as string,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async restore(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await versionService.restoreVersion(
          getUserId(req),
          req.params.fileId as string,
          req.params.versionId as string,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  };
}
