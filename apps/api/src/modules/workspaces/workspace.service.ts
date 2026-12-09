import crypto from 'node:crypto';
import { type CollaboratorRole, type WorkspaceItem, type WorkspaceRole } from '@cloudvault/shared';
import { config } from '../../config/index.js';
import { AppError } from '../../middleware/error-handler.js';
import { type EmailService } from '../email/email.service.js';
import { hashSecurityToken } from '../security/account-security.service.js';
import { type UserRepository } from '../users/user.repository.js';
import { type WorkspaceMemberRecord, type WorkspaceRepository } from './workspace.repository.js';

export interface WorkspaceServiceDeps {
  workspaceRepo: WorkspaceRepository;
  userRepo?: UserRepository;
  emailService?: EmailService;
}

export function createWorkspaceService({
  workspaceRepo,
  userRepo,
  emailService,
}: WorkspaceServiceDeps) {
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

    async inviteMember(
      actorId: string,
      workspaceId: string,
      email: string,
      role: CollaboratorRole,
    ): Promise<{ invited: true; token?: string }> {
      const actorRole = await workspaceRepo.getMemberRole(workspaceId, actorId);
      if (actorRole !== 'owner') {
        throw new AppError(403, 'OWNER_REQUIRED', 'Only workspace owners can invite members');
      }
      const ws = await workspaceRepo.findById(workspaceId);
      if (!ws) {
        throw new AppError(404, 'WORKSPACE_NOT_FOUND', 'Workspace not found');
      }

      const rawToken = crypto.randomBytes(32).toString('base64url');
      const tokenHash = hashSecurityToken(rawToken);
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      await workspaceRepo.createInvite({
        workspaceId,
        email: email.toLowerCase(),
        role,
        tokenHash,
        invitedBy: actorId,
        expiresAt,
      });

      const inviteUrl = `${config.email.appBaseUrl}/invites/accept?token=${encodeURIComponent(rawToken)}`;
      await emailService?.send({
        to: email.toLowerCase(),
        subject: `You're invited to ${ws.name} on CloudVault`,
        text: `Accept your invite to ${ws.name}: ${inviteUrl}`,
        html: `<p>You have been invited as <strong>${role}</strong> to <strong>${ws.name}</strong>. <a href="${inviteUrl}">Accept Invite</a></p>`,
      });

      return config.isTest ? { invited: true, token: rawToken } : { invited: true };
    },

    async acceptInvite(
      userId: string,
      rawToken: string,
    ): Promise<{ workspaceId: string; role: WorkspaceRole }> {
      const tokenHash = hashSecurityToken(rawToken);
      const invite = await workspaceRepo.findInviteByHash(tokenHash);
      if (!invite || invite.acceptedAt || invite.expiresAt <= new Date()) {
        throw new AppError(400, 'INVALID_OR_EXPIRED_INVITE', 'Invite token is invalid or expired');
      }

      if (userRepo) {
        const user = await userRepo.findById(userId);
        if (!user || user.email.toLowerCase() !== invite.email.toLowerCase()) {
          throw new AppError(403, 'INVITE_EMAIL_MISMATCH', 'Invite belongs to another email');
        }
      }

      await workspaceRepo.addMember(invite.workspaceId, userId, invite.role);
      await workspaceRepo.markInviteAccepted(invite.id);
      return { workspaceId: invite.workspaceId, role: invite.role };
    },
  };
}

export type WorkspaceService = ReturnType<typeof createWorkspaceService>;
