import type { CreateShareInput, VerifySharePasswordInput } from '@cloudvault/shared';
import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../../middleware/error-handler.js';
import type { ShareService } from './share.service.js';

function getUserId(req: Request): string {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.user.id;
}

export function createShareController(shareService: ShareService) {
  return {
    async create(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await shareService.createShare(getUserId(req), req.body as CreateShareInput);
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },

    async list(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await shareService.listShares(getUserId(req));
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async revoke(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await shareService.revokeShare(getUserId(req), req.params.id as string);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async getPublic(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const unlockToken = req.header('x-share-pass') ?? undefined;
        const folderId = (req.query.folderId as string | undefined) || undefined;
        const result = await shareService.getPublicShare(
          req.params.token as string,
          unlockToken,
          folderId,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async verifyPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { password } = req.body as VerifySharePasswordInput;
        const result = await shareService.verifySharePassword(req.params.token as string, password);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async downloadPublic(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const unlockToken = req.header('x-share-pass') ?? undefined;
        const fileId = (req.query.fileId as string | undefined) || undefined;
        const result = await shareService.getPublicDownload(
          req.params.token as string,
          unlockToken,
          fileId,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  };
}
