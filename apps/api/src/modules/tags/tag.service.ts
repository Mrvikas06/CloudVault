import { type CreateTagInput, type FileItem, type TagItem } from '@cloudvault/shared';
import { AppError } from '../../middleware/error-handler.js';
import { type FileRepository, toFileItem } from '../files/file.repository.js';
import { type TagRepository, toTagItem } from './tag.repository.js';

export interface TagServiceDeps {
  tagRepo: TagRepository;
  fileRepo: FileRepository;
}

export function createTagService({ tagRepo, fileRepo }: TagServiceDeps) {
  return {
    async listTags(userId: string): Promise<{ tags: TagItem[] }> {
      const records = await tagRepo.listByOwner(userId);
      return { tags: records.map(toTagItem) };
    },

    async createTag(userId: string, input: CreateTagInput): Promise<{ tag: TagItem }> {
      const record = await tagRepo.create(userId, input.name, input.color);
      return { tag: toTagItem(record) };
    },

    async assignTag(userId: string, fileId: string, tagId: string): Promise<{ assigned: true }> {
      const [file, tag] = await Promise.all([
        fileRepo.findByIdForOwner(fileId, userId),
        tagRepo.findByIdForOwner(tagId, userId),
      ]);
      if (!file) {
        throw new AppError(404, 'FILE_NOT_FOUND', 'File not found');
      }
      if (!tag) {
        throw new AppError(404, 'TAG_NOT_FOUND', 'Tag not found');
      }
      await tagRepo.assignToFile(fileId, tagId);
      return { assigned: true };
    },

    async unassignTag(userId: string, fileId: string, tagId: string): Promise<{ removed: true }> {
      const [file, tag] = await Promise.all([
        fileRepo.findByIdForOwner(fileId, userId),
        tagRepo.findByIdForOwner(tagId, userId),
      ]);
      if (!file) {
        throw new AppError(404, 'FILE_NOT_FOUND', 'File not found');
      }
      if (!tag) {
        throw new AppError(404, 'TAG_NOT_FOUND', 'Tag not found');
      }
      await tagRepo.unassignFromFile(fileId, tagId);
      return { removed: true };
    },

    async listFilesByTag(userId: string, tagId: string): Promise<{ files: FileItem[] }> {
      const tag = await tagRepo.findByIdForOwner(tagId, userId);
      if (!tag) {
        throw new AppError(404, 'TAG_NOT_FOUND', 'Tag not found');
      }
      const records = await tagRepo.listFilesByTag(tagId, userId);
      return { files: records.map(toFileItem) };
    },
  };
}

export type TagService = ReturnType<typeof createTagService>;
