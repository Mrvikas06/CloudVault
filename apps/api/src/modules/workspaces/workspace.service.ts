import { type WorkspaceItem } from '@cloudvault/shared';
import { type WorkspaceRepository } from './workspace.repository.js';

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
  };
}

export type WorkspaceService = ReturnType<typeof createWorkspaceService>;
