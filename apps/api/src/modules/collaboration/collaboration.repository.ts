import { type CollaboratorRole } from '@cloudvault/shared';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { fileComments, userShares } from '../../db/schema/collaboration.js';
import { files } from '../../db/schema/files.js';
import { folders } from '../../db/schema/folders.js';
import { users } from '../../db/schema/users.js';

export interface UserShareRecord {
  id: string;
  ownerId: string;
  recipientUserId: string;
  resourceType: string;
  fileId: string | null;
  folderId: string | null;
  role: 'owner' | 'editor' | 'viewer';
  createdAt: Date;
  resourceName?: string;
  ownerEmail?: string;
}

export interface FileCommentRecord {
  id: string;
  fileId: string;
  authorId: string;
  authorName?: string;
  body: string;
  createdAt: Date;
}

export interface CollaborationRepository {
  createUserShare(input: {
    ownerId: string;
    recipientUserId: string;
    resourceType: 'file' | 'folder';
    fileId: string | null;
    folderId: string | null;
    role: CollaboratorRole;
  }): Promise<UserShareRecord>;
  listSharedWithUser(recipientUserId: string): Promise<UserShareRecord[]>;
  findUserShareForResource(
    recipientUserId: string,
    resourceType: 'file' | 'folder',
    resourceId: string,
  ): Promise<UserShareRecord | null>;
  findUserShareById(id: string, ownerId: string): Promise<UserShareRecord | null>;
  updateUserShareRole(id: string, ownerId: string, role: CollaboratorRole): Promise<boolean>;
  deleteUserShare(id: string, ownerId: string): Promise<boolean>;
  createComment(fileId: string, authorId: string, body: string): Promise<FileCommentRecord>;
  listComments(fileId: string): Promise<FileCommentRecord[]>;
}

export const drizzleCollaborationRepository: CollaborationRepository = {
  async createUserShare(input) {
    const [row] = await db.insert(userShares).values(input).returning();
    if (!row) {
      throw new Error('Failed to create user share');
    }
    return row;
  },

  async listSharedWithUser(recipientUserId) {
    const rows = await db
      .select({
        id: userShares.id,
        ownerId: userShares.ownerId,
        recipientUserId: userShares.recipientUserId,
        resourceType: userShares.resourceType,
        fileId: userShares.fileId,
        folderId: userShares.folderId,
        role: userShares.role,
        createdAt: userShares.createdAt,
        ownerEmail: users.email,
        fileName: files.name,
        folderName: folders.name,
      })
      .from(userShares)
      .innerJoin(users, eq(userShares.ownerId, users.id))
      .leftJoin(files, eq(userShares.fileId, files.id))
      .leftJoin(folders, eq(userShares.folderId, folders.id))
      .where(eq(userShares.recipientUserId, recipientUserId))
      .orderBy(desc(userShares.createdAt));

    return rows.map((r) => ({
      id: r.id,
      ownerId: r.ownerId,
      recipientUserId: r.recipientUserId,
      resourceType: r.resourceType,
      fileId: r.fileId,
      folderId: r.folderId,
      role: r.role,
      createdAt: r.createdAt,
      ownerEmail: r.ownerEmail,
      resourceName: r.fileName ?? r.folderName ?? 'Shared item',
    }));
  },

  async findUserShareForResource(recipientUserId, resourceType, resourceId) {
    const cond =
      resourceType === 'file'
        ? eq(userShares.fileId, resourceId)
        : eq(userShares.folderId, resourceId);
    const [row] = await db
      .select()
      .from(userShares)
      .where(and(eq(userShares.recipientUserId, recipientUserId), cond))
      .limit(1);
    return row ?? null;
  },

  async findUserShareById(id, ownerId) {
    const [row] = await db
      .select()
      .from(userShares)
      .where(and(eq(userShares.id, id), eq(userShares.ownerId, ownerId)))
      .limit(1);
    return row ?? null;
  },

  async updateUserShareRole(id, ownerId, role) {
    const rows = await db
      .update(userShares)
      .set({ role })
      .where(and(eq(userShares.id, id), eq(userShares.ownerId, ownerId)))
      .returning({ id: userShares.id });
    return rows.length > 0;
  },

  async deleteUserShare(id, ownerId) {
    const rows = await db
      .delete(userShares)
      .where(and(eq(userShares.id, id), eq(userShares.ownerId, ownerId)))
      .returning({ id: userShares.id });
    return rows.length > 0;
  },

  async createComment(fileId, authorId, body) {
    const [row] = await db.insert(fileComments).values({ fileId, authorId, body }).returning();
    if (!row) {
      throw new Error('Failed to create comment');
    }
    return row;
  },

  async listComments(fileId) {
    return db
      .select({
        id: fileComments.id,
        fileId: fileComments.fileId,
        authorId: fileComments.authorId,
        authorName: users.name,
        body: fileComments.body,
        createdAt: fileComments.createdAt,
      })
      .from(fileComments)
      .innerJoin(users, eq(fileComments.authorId, users.id))
      .where(eq(fileComments.fileId, fileId))
      .orderBy(desc(fileComments.createdAt));
  },
};
