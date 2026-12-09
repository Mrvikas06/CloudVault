import { type WorkspaceRole } from '@cloudvault/shared';
import { and, eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { workspaceInvites, workspaceMembers, workspaces } from '../../db/schema/collaboration.js';
import { users } from '../../db/schema/users.js';

export interface WorkspaceRecord {
  id: string;
  name: string;
  ownerId: string;
  createdAt: Date;
}

export interface WorkspaceMemberRecord {
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  email?: string;
  name?: string;
  joinedAt: Date;
}

export interface WorkspaceInviteRecord {
  id: string;
  workspaceId: string;
  email: string;
  role: WorkspaceRole;
  tokenHash: string;
  invitedBy: string;
  expiresAt: Date;
  acceptedAt: Date | null;
}

export interface WorkspaceRepository {
  createWorkspace(ownerId: string, name: string): Promise<WorkspaceRecord>;
  listForUser(userId: string): Promise<Array<WorkspaceRecord & { role: WorkspaceRole }>>;
  findById(workspaceId: string): Promise<WorkspaceRecord | null>;
  addMember(workspaceId: string, userId: string, role: WorkspaceRole): Promise<void>;
  getMemberRole(workspaceId: string, userId: string): Promise<WorkspaceRole | null>;
  listMembers(workspaceId: string): Promise<WorkspaceMemberRecord[]>;
  updateMemberRole(workspaceId: string, userId: string, role: WorkspaceRole): Promise<boolean>;
  removeMember(workspaceId: string, userId: string): Promise<boolean>;
  createInvite(input: {
    workspaceId: string;
    email: string;
    role: WorkspaceRole;
    tokenHash: string;
    invitedBy: string;
    expiresAt: Date;
  }): Promise<WorkspaceInviteRecord>;
  findInviteByHash(tokenHash: string): Promise<WorkspaceInviteRecord | null>;
  markInviteAccepted(inviteId: string): Promise<void>;
}

export const drizzleWorkspaceRepository: WorkspaceRepository = {
  async createWorkspace(ownerId, name) {
    const [row] = await db.insert(workspaces).values({ ownerId, name }).returning();
    if (!row) {
      throw new Error('Failed to create workspace');
    }
    await db
      .insert(workspaceMembers)
      .values({ workspaceId: row.id, userId: ownerId, role: 'owner' });
    return row;
  },

  async listForUser(userId) {
    const rows = await db
      .select({
        id: workspaces.id,
        name: workspaces.name,
        ownerId: workspaces.ownerId,
        createdAt: workspaces.createdAt,
        role: workspaceMembers.role,
      })
      .from(workspaceMembers)
      .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
      .where(eq(workspaceMembers.userId, userId));
    return rows;
  },

  async findById(workspaceId) {
    const [row] = await db.select().from(workspaces).where(eq(workspaces.id, workspaceId)).limit(1);
    return row ?? null;
  },

  async addMember(workspaceId, userId, role) {
    await db
      .insert(workspaceMembers)
      .values({ workspaceId, userId, role })
      .onConflictDoUpdate({
        target: [workspaceMembers.workspaceId, workspaceMembers.userId],
        set: { role },
      });
  },

  async getMemberRole(workspaceId, userId) {
    const [row] = await db
      .select({ role: workspaceMembers.role })
      .from(workspaceMembers)
      .where(
        and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, userId)),
      )
      .limit(1);
    return row?.role ?? null;
  },

  async listMembers(workspaceId) {
    return db
      .select({
        workspaceId: workspaceMembers.workspaceId,
        userId: workspaceMembers.userId,
        role: workspaceMembers.role,
        email: users.email,
        name: users.name,
        joinedAt: workspaceMembers.joinedAt,
      })
      .from(workspaceMembers)
      .innerJoin(users, eq(workspaceMembers.userId, users.id))
      .where(eq(workspaceMembers.workspaceId, workspaceId));
  },

  async updateMemberRole(workspaceId, userId, role) {
    const rows = await db
      .update(workspaceMembers)
      .set({ role })
      .where(
        and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, userId)),
      )
      .returning({ userId: workspaceMembers.userId });
    return rows.length > 0;
  },

  async removeMember(workspaceId, userId) {
    const rows = await db
      .delete(workspaceMembers)
      .where(
        and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, userId)),
      )
      .returning({ userId: workspaceMembers.userId });
    return rows.length > 0;
  },

  async createInvite(input) {
    const [row] = await db.insert(workspaceInvites).values(input).returning();
    if (!row) {
      throw new Error('Failed to create workspace invite');
    }
    return row;
  },

  async findInviteByHash(tokenHash) {
    const [row] = await db
      .select()
      .from(workspaceInvites)
      .where(eq(workspaceInvites.tokenHash, tokenHash))
      .limit(1);
    return row ?? null;
  },

  async markInviteAccepted(inviteId) {
    await db
      .update(workspaceInvites)
      .set({ acceptedAt: new Date() })
      .where(eq(workspaceInvites.id, inviteId));
  },
};
