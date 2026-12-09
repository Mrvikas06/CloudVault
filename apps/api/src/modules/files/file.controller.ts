import type {
  ConfirmUploadInput,
  MultipartAbortInput,
  MultipartCompleteInput,
  MultipartInitInput,
  MultipartPartUrlInput,
  PresignUploadInput,
  RenameItemInput,
} from '@cloudvault/shared';
import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../../middleware/error-handler.js';
import type { FileService } from './file.service.js';
import type { ZipService } from './zip.service.js';

function getUserId(req: Request): string {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.user.id;
}

export function createFileController(fileService: FileService, zipService?: ZipService) {
  return {
    async list(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const files = await fileService.listFiles(getUserId(req));
        res.status(200).json({ files });
      } catch (err) {
        next(err);
      }
    },

    async presignUpload(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await fileService.presignUpload(
          getUserId(req),
          req.body as PresignUploadInput,
        );
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },

    async confirmUpload(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { fileId } = req.body as ConfirmUploadInput;
        const result = await fileService.confirmUpload(getUserId(req), fileId);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async initMultipart(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await fileService.initMultipartUpload(
          getUserId(req),
          req.body as MultipartInitInput,
        );
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },

    async getMultipartPartUrl(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await fileService.getMultipartPartUrl(
          getUserId(req),
          req.body as MultipartPartUrlInput,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async completeMultipart(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await fileService.completeMultipartUpload(
          getUserId(req),
          req.body as MultipartCompleteInput,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async abortMultipart(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        await fileService.abortMultipartUpload(getUserId(req), req.body as MultipartAbortInput);
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    },

    async presignDownload(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await fileService.getPresignedDownload(
          getUserId(req),
          req.params.id as string,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async presignPreview(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await fileService.getPresignedPreview(
          getUserId(req),
          req.params.id as string,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async presignThumbnail(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await fileService.getPresignedThumbnail(
          getUserId(req),
          req.params.id as string,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async rename(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { name } = req.body as RenameItemInput;
        const result = await fileService.renameFile(getUserId(req), req.params.id as string, name);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async listStarred(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const files = await fileService.listStarredFiles(getUserId(req));
        res.status(200).json({ files });
      } catch (err) {
        next(err);
      }
    },

    async listRecent(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const rawLimit = typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined;
        const limit = rawLimit && Number.isFinite(rawLimit) ? rawLimit : 30;
        const files = await fileService.listRecentFiles(getUserId(req), limit);
        res.status(200).json({ files });
      } catch (err) {
        next(err);
      }
    },

    async setStarred(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { isStarred } = req.body as { isStarred: boolean };
        const result = await fileService.setFileStarred(
          getUserId(req),
          req.params.id as string,
          isStarred,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async setColorLabel(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { colorLabel } = req.body as { colorLabel: string };
        const result = await fileService.setFileColorLabel(
          getUserId(req),
          req.params.id as string,
          colorLabel,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async duplicate(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const body = (req.body ?? {}) as { folderId?: string | null };
        const result = await fileService.duplicateFile(
          getUserId(req),
          req.params.id as string,
          body.folderId,
        );
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },

    async checkDuplicates(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { contentHash } = req.body as { contentHash: string };
        const duplicates = await fileService.findDuplicatesByHash(getUserId(req), contentHash);
        res.status(200).json({ duplicates });
      } catch (err) {
        next(err);
      }
    },

    async downloadZip(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        if (!zipService) {
          throw new AppError(501, 'NOT_IMPLEMENTED', 'Zip download not configured');
        }
        const { fileIds, folderIds } = req.body as { fileIds?: string[]; folderIds?: string[] };
        const entries = await zipService.collectEntriesForItems(getUserId(req), {
          fileIds,
          folderIds,
        });

        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', 'attachment; filename="cloudvault-archive.zip"');
        await zipService.streamZipToWritable(entries, res);
      } catch (err) {
        next(err);
      }
    },
  };
}
