import type { CreateFolderInput, MoveItemsInput, RenameItemInput } from '@cloudvault/shared';
import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../../middleware/error-handler.js';
import type { ZipService } from '../files/zip.service.js';
import type { FolderService } from './folder.service.js';

function getUserId(req: Request): string {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.user.id;
}

export function createFolderController(folderService: FolderService, zipService?: ZipService) {
  return {
    async listTree(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await folderService.listTree(getUserId(req));
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async getPath(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const breadcrumbs = await folderService.getBreadcrumbs(
          getUserId(req),
          req.params.id as string,
        );
        res.status(200).json({ breadcrumbs });
      } catch (err) {
        next(err);
      }
    },

    async getContents(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const folderId =
          (req.params.id as string | undefined) ??
          ((req.query.folderId as string | undefined) || null);
        const result = await folderService.getContents(getUserId(req), folderId);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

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

    async rename(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await folderService.renameFolder(
          getUserId(req),
          req.params.id as string,
          req.body as RenameItemInput,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async move(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await folderService.moveItems(getUserId(req), req.body as MoveItemsInput);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async copy(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const body = (req.body ?? {}) as { targetParentId?: string | null };
        const result = await folderService.copyFolder(
          getUserId(req),
          req.params.id as string,
          body.targetParentId,
        );
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },

    async downloadZip(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        if (!zipService) {
          throw new AppError(501, 'NOT_IMPLEMENTED', 'Folder zip streaming not configured');
        }
        const folderId = req.params.id as string;
        const entries = await zipService.collectEntriesForItems(getUserId(req), {
          folderIds: [folderId],
        });

        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', `attachment; filename="folder-${folderId}.zip"`);
        await zipService.streamZipToWritable(entries, res);
      } catch (err) {
        next(err);
      }
    },
  };
}
