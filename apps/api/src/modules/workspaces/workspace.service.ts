import { type CollaboratorRole, type WorkspaceItem, type WorkspaceRole } from '@cloudvault/shared';
import { AppError } from '../../middleware/error-handler.js';
import { type WorkspaceMemberRecord, type WorkspaceRepository } from './workspace.repository.js';

export interface WorkspaceServiceDeps {
  workspaceRepo: WorkspaceRepository;
}

export function createWorkspaceService({ workspaceRepo }: WorkspaceServiceDeps) {
  return {
    async listWorkspaces(userId: string): Promise<{ workspaces: WorkspaceItem[] }> {
      const rows = await workspaceRepo.listForUser(userId);
      return {
        workspaces: rows.map((w) => ({
          id: w.id,
          name: w.name,
          ownerId: w.ownerId,
          role: w.role,
          createdAt: w.createdAt.toISOString(),
        })),
      };
    },

    async createWorkspace(userId: string, name: string): Promise<{ workspace: WorkspaceItem }> {
      const created = await workspaceRepo.createWorkspace(userId, name);
      return {
        workspace: {
          id: created.id,
          name: created.name,
          ownerId: created.ownerId,
          role: 'owner',
          createdAt: created.createdAt.toISOString(),
        },
      };
    },

    async listMembers(
      userId: string,
      workspaceId: string,
    ): Promise<{ members: WorkspaceMemberRecord[] }> {
      const role = await workspaceRepo.getMemberRole(workspaceId, userId);
      if (!role) {
        throw new AppError(403, 'WORKSPACE_ACCESS_DENIED', 'Not a member of this workspace');
      }
      const members = await workspaceRepo.listMembers(workspaceId);
      return { members };
    },

    async updateMemberRole(
      actorId: string,
      workspaceId: string,
      targetUserId: string,
      newRole: CollaboratorRole,
    ): Promise<{ updated: true }> {
      const actorRole: WorkspaceRole | null = await workspaceRepo.getMemberRole(
        workspaceId,
        actorId,
      );
      if (actorRole !== 'owner') {
        throw new AppError(403, 'OWNER_REQUIRED', 'Only workspace owners can update member roles');
      }
      if (actorId === targetUserId) {
        throw new AppError(400, 'CANNOT_DEMOTE_SELF', 'Workspace owner cannot demote themselves');
      }
      const ok = await workspaceRepo.updateMemberRole(workspaceId, targetUserId, newRole);
      if (!ok) {
        throw new AppError(404, 'MEMBER_NOT_FOUND', 'Workspace member not found');
      }
      return { updated: true };
    },

    async removeMember(
      actorId: string,
      workspaceId: string,
      targetUserId: string,
    ): Promise<{ removed: true }> {
      const actorRole = await workspaceRepo.getMemberRole(workspaceId, actorId);
      if (actorRole !== 'owner' && actorId !== targetUserId) {
        throw new AppError(403, 'OWNER_REQUIRED', 'Only workspace owners can remove members');
      }
      const ws = await workspaceRepo.findById(workspaceId);
      if (ws?.ownerId === targetUserId) {
        throw new AppError(400, 'CANNOT_REMOVE_OWNER', 'Cannot remove workspace owner');
      }
      const ok = await workspaceRepo.removeMember(workspaceId, targetUserId);
      if (!ok) {
        throw new AppError(404, 'MEMBER_NOT_FOUND', 'Workspace member not found');
      }
      return { removed: true };
    },
  };
}

export type WorkspaceService = ReturnType<typeof createWorkspaceService>;
