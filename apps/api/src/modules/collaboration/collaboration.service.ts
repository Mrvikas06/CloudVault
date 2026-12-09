import { type CollaboratorRole, type WorkspaceRole } from '@cloudvault/shared';
import { AppError } from '../../middleware/error-handler.js';
import { assertRequiredRole } from '../../middleware/roles.js';
import { type FileRepository } from '../files/file.repository.js';
import { type FolderRepository } from '../folders/folder.repository.js';
import { type UserRepository } from '../users/user.repository.js';
import {
  type CollaborationRepository,
  type FileCommentRecord,
  type UserShareRecord,
} from './collaboration.repository.js';

export interface CollaborationServiceDeps {
  collabRepo: CollaborationRepository;
  userRepo: UserRepository;
  fileRepo: FileRepository;
  folderRepo: FolderRepository;
}

export function createCollaborationService({
  collabRepo,
  userRepo,
  fileRepo,
  folderRepo,
}: CollaborationServiceDeps) {
  async function resolveRole(
    userId: string,
    resourceType: 'file' | 'folder',
    resourceId: string,
  ): Promise<WorkspaceRole | null> {
    if (resourceType === 'file') {
      const owned = await fileRepo.findByIdForOwner(resourceId, userId);
      if (owned) return 'owner';
    } else {
      const owned = await folderRepo.findByIdForOwner(resourceId, userId);
      if (owned) return 'owner';
    }
    const share = await collabRepo.findUserShareForResource(userId, resourceType, resourceId);
    return share?.role ?? null;
  }

  return {
    async shareWithUser(
      ownerId: string,
      input: {
        recipientEmail: string;
        resourceType: 'file' | 'folder';
        resourceId: string;
        role: CollaboratorRole;
      },
    ): Promise<{ share: UserShareRecord }> {
      if (input.resourceType === 'file') {
        const file = await fileRepo.findByIdForOwner(input.resourceId, ownerId);
        if (!file) throw new AppError(404, 'FILE_NOT_FOUND', 'File not found');
      } else {
        const folder = await folderRepo.findByIdForOwner(input.resourceId, ownerId);
        if (!folder) throw new AppError(404, 'FOLDER_NOT_FOUND', 'Folder not found');
      }

      const recipient = await userRepo.findByEmail(input.recipientEmail.toLowerCase());
      if (!recipient) {
        throw new AppError(404, 'USER_NOT_FOUND', 'Recipient user not found');
      }
      if (recipient.id === ownerId) {
        throw new AppError(400, 'CANNOT_SHARE_WITH_SELF', 'Cannot share an item with yourself');
      }

      const share = await collabRepo.createUserShare({
        ownerId,
        recipientUserId: recipient.id,
        resourceType: input.resourceType,
        fileId: input.resourceType === 'file' ? input.resourceId : null,
        folderId: input.resourceType === 'folder' ? input.resourceId : null,
        role: input.role,
      });

      return { share };
    },

    async listSharedWithMe(userId: string): Promise<{ items: UserShareRecord[] }> {
      const items = await collabRepo.listSharedWithUser(userId);
      return { items };
    },

    async updateShareRole(
      ownerId: string,
      shareId: string,
      role: CollaboratorRole,
    ): Promise<{ updated: true }> {
      const ok = await collabRepo.updateUserShareRole(shareId, ownerId, role);
      if (!ok) {
        throw new AppError(404, 'SHARE_NOT_FOUND', 'User share not found');
      }
      return { updated: true };
    },

    async revokeUserShare(ownerId: string, shareId: string): Promise<{ removed: true }> {
      const ok = await collabRepo.deleteUserShare(shareId, ownerId);
      if (!ok) {
        throw new AppError(404, 'SHARE_NOT_FOUND', 'User share not found');
      }
      return { removed: true };
    },

    async assertAccess(
      userId: string,
      resourceType: 'file' | 'folder',
      resourceId: string,
      requiredRole: WorkspaceRole,
    ): Promise<WorkspaceRole> {
      const role = await resolveRole(userId, resourceType, resourceId);
      assertRequiredRole(role, requiredRole, 'You do not have permission for this action');
      return role;
    },

    async addComment(
      userId: string,
      fileId: string,
      body: string,
    ): Promise<{ comment: FileCommentRecord }> {
      const role = await resolveRole(userId, 'file', fileId);
      assertRequiredRole(role, 'viewer', 'You do not have access to comment on this file');
      const comment = await collabRepo.createComment(fileId, userId, body);
      return { comment };
    },

    async listComments(userId: string, fileId: string): Promise<{ comments: FileCommentRecord[] }> {
      const role = await resolveRole(userId, 'file', fileId);
      assertRequiredRole(role, 'viewer', 'You do not have access to view comments on this file');
      const comments = await collabRepo.listComments(fileId);
      return { comments };
    },
  };
}

export type CollaborationService = ReturnType<typeof createCollaborationService>;
