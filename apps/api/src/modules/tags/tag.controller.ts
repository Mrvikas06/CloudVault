import { type CreateTagInput } from '@cloudvault/shared';
import { type NextFunction, type Request, type Response } from 'express';
import { AppError } from '../../middleware/error-handler.js';
import { type TagService } from './tag.service.js';

function getUserId(req: Request): string {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.user.id;
}

export function createTagController(tagService: TagService) {
  return {
    async list(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await tagService.listTags(getUserId(req));
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async create(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await tagService.createTag(getUserId(req), req.body as CreateTagInput);
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },

    async assign(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { fileId, tagId } = req.body as { fileId: string; tagId: string };
        const result = await tagService.assignTag(getUserId(req), fileId, tagId);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async unassign(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { fileId, tagId } = req.body as { fileId: string; tagId: string };
        const result = await tagService.unassignTag(getUserId(req), fileId, tagId);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async listFiles(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await tagService.listFilesByTag(getUserId(req), req.params.id as string);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  };
}
