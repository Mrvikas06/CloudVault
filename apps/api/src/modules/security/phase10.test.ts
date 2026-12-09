import crypto from 'node:crypto';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import type { FileRecord } from '../../db/schema/files.js';
import type { FolderRecord } from '../../db/schema/folders.js';
import type { NotificationRecord } from '../../db/schema/notifications.js';
import type { RefreshTokenRecord, UserRecord } from '../../db/schema/users.js';
import { runEmailDigestJob } from '../../jobs/processors/email-digest.js';
import { signAccessToken } from '../../lib/jwt.js';
import { hashPassword } from '../../lib/password.js';
import { createAdminRouter } from '../admin/admin.routes.js';
import { type AdminRepository, createAdminService } from '../admin/admin.service.js';
import type { RefreshTokenRepository } from '../auth/auth.repository.js';
import { createAuthRouter } from '../auth/auth.routes.js';
import { createAuthService } from '../auth/auth.service.js';
import type {
  CollaborationRepository,
  FileCommentRecord,
  UserShareRecord,
} from '../collaboration/collaboration.repository.js';
import { createCollaborationRouter } from '../collaboration/collaboration.routes.js';
import { createCollaborationService } from '../collaboration/collaboration.service.js';
import type { EmailMessage, EmailService } from '../email/email.service.js';
import type { FileRepository } from '../files/file.repository.js';
import type { FolderRepository } from '../folders/folder.repository.js';
import { createNotificationRouter } from '../notifications/notification.routes.js';
import {
  createNotificationService,
  type NotificationRepository,
} from '../notifications/notification.service.js';
import type { StorageService } from '../storage/storage.service.js';
import type { UserRepository } from '../users/user.repository.js';
import type {
  WorkspaceInviteRecord,
  WorkspaceMemberRecord,
  WorkspaceRecord,
  WorkspaceRepository,
} from '../workspaces/workspace.repository.js';
import { createWorkspaceRouter } from '../workspaces/workspace.routes.js';
import { createWorkspaceService } from '../workspaces/workspace.service.js';
import {
  type AccountLifecycleRepository,
  createAccountLifecycleService,
} from './account-lifecycle.service.js';
import {
  type AccountSecurityRepository,
  createAccountSecurityService,
  type SecurityTokenRecord,
} from './account-security.service.js';
import {
  type ApiKeyRecord,
  type ApiKeyRepository,
  createApiKeyService,
} from './api-keys.service.js';
import { createSecurityRouter } from './security.routes.js';
import { generateTotpCode } from './totp.js';
import {
  createTotpService,
  type RecoveryCodeRecord,
  type TotpRecord,
  type TotpRepository,
} from './totp.service.js';

async function createPhase10Context() {
  const ownerId = crypto.randomUUID();
  const teammateId = crypto.randomUUID();
  const adminId = crypto.randomUUID();

  const usersMap = new Map<string, UserRecord>();
  const pwHash = await hashPassword('Password123!');
  for (const [id, email, name] of [
    [ownerId, 'owner@cloudvault.app', 'Owner'],
    [teammateId, 'teammate@cloudvault.app', 'Teammate'],
    [adminId, 'admin@cloudvault.app', 'Admin'],
  ] as const) {
    usersMap.set(id, {
      id,
      email,
      name,
      passwordHash: pwHash,
      storageQuotaBytes: 5000,
      storageUsedBytes: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  const sentEmails: EmailMessage[] = [];
  const emailService: EmailService = {
    async send(msg) {
      sentEmails.push(msg);
    },
  };

  const verifications = new Map<string, SecurityTokenRecord>();
  const resets = new Map<string, SecurityTokenRecord>();
  const refreshTokens = new Map<string, RefreshTokenRecord>();
  const totpMap = new Map<string, TotpRecord>();
  const recoveryList: RecoveryCodeRecord[] = [];
  const apiKeysMap = new Map<string, ApiKeyRecord>();
  const workspacesMap = new Map<string, WorkspaceRecord>();
  const membersList: WorkspaceMemberRecord[] = [];
  const invitesMap = new Map<string, WorkspaceInviteRecord>();
  const userSharesMap = new Map<string, UserShareRecord>();
  const commentsList: FileCommentRecord[] = [];
  const notificationsList: NotificationRecord[] = [];
  const suspendedSet = new Set<string>();
  const deletedStorageKeys: string[] = [];

  const fileId = crypto.randomUUID();
  const filesMap = new Map<string, FileRecord>([
    [
      fileId,
      {
        id: fileId,
        ownerId,
        folderId: null,
        name: 'team-plan.pdf',
        storageKey: 'u/team-plan.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1024,
        contentHash: null,
        thumbnailKey: null,
        status: 'ready',
        scanStatus: 'clean',
        isQuarantined: false,
        isStarred: false,
        colorLabel: 'none',
        isDeleted: false,
        deletedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
  ]);

  const userRepo: UserRepository = {
    async findByEmail(email) {
      return [...usersMap.values()].find((u) => u.email === email) ?? null;
    },
    async findById(id) {
      return usersMap.get(id) ?? null;
    },
    async create() {
      throw new Error('unused');
    },
    async incrementStorageUsed(id, delta) {
      const u = usersMap.get(id);
      if (u) u.storageUsedBytes += delta;
    },
    async setStorageUsed(id, bytes) {
      const u = usersMap.get(id);
      if (u) u.storageUsedBytes = bytes;
    },
  };

  const securityRepo: AccountSecurityRepository = {
    async createVerificationToken(userId, tokenHash, expiresAt) {
      verifications.set(tokenHash, {
        id: crypto.randomUUID(),
        userId,
        tokenHash,
        expiresAt,
        usedAt: null,
      });
    },
    async findVerificationByHash(hash) {
      return verifications.get(hash) ?? null;
    },
    async markVerificationUsed(id) {
      for (const v of verifications.values()) if (v.id === id) v.usedAt = new Date();
    },
    async createPasswordResetToken(userId, tokenHash, expiresAt) {
      resets.set(tokenHash, {
        id: crypto.randomUUID(),
        userId,
        tokenHash,
        expiresAt,
        usedAt: null,
      });
    },
    async findPasswordResetByHash(hash) {
      return resets.get(hash) ?? null;
    },
    async markPasswordResetUsed(id) {
      for (const r of resets.values()) if (r.id === id) r.usedAt = new Date();
    },
    async updatePasswordHash(userId, newHash) {
      const u = usersMap.get(userId);
      if (u) u.passwordHash = newHash;
    },
    async revokeAllUserRefreshTokens(userId) {
      for (const t of refreshTokens.values()) if (t.userId === userId) t.revokedAt = new Date();
    },
  };

  const refreshRepo: RefreshTokenRepository = {
    async create(input) {
      const rec: RefreshTokenRecord = {
        id: crypto.randomUUID(),
        userId: input.userId,
        tokenHash: input.tokenHash,
        familyId: input.familyId,
        expiresAt: input.expiresAt,
        revokedAt: null,
        createdAt: new Date(),
      };
      refreshTokens.set(rec.id, rec);
      return rec;
    },
    async findByTokenHash(hash) {
      return [...refreshTokens.values()].find((r) => r.tokenHash === hash) ?? null;
    },
    async revokeById(id) {
      const rec = refreshTokens.get(id);
      if (rec) rec.revokedAt = new Date();
    },
    async revokeFamily(familyId) {
      for (const r of refreshTokens.values()) if (r.familyId === familyId) r.revokedAt = new Date();
    },
    async revokeByTokenHash(hash) {
      for (const r of refreshTokens.values()) if (r.tokenHash === hash) r.revokedAt = new Date();
    },
    async listActiveByUser(userId) {
      return [...refreshTokens.values()].filter((r) => r.userId === userId && !r.revokedAt);
    },
    async revokeForUser(id, userId) {
      const rec = refreshTokens.get(id);
      if (!rec || rec.userId !== userId || rec.revokedAt) return false;
      rec.revokedAt = new Date();
      return true;
    },
  };

  const totpRepo: TotpRepository = {
    async upsertSecret(userId, secret) {
      const rec: TotpRecord = { userId, secret, enabled: false, verifiedAt: null };
      totpMap.set(userId, rec);
      return rec;
    },
    async findByUserId(userId) {
      return totpMap.get(userId) ?? null;
    },
    async setEnabled(userId, enabled) {
      const rec = totpMap.get(userId);
      if (rec) rec.enabled = enabled;
    },
    async replaceRecoveryCodes(userId, hashes) {
      for (let i = recoveryList.length - 1; i >= 0; i -= 1) {
        if (recoveryList[i]?.userId === userId) recoveryList.splice(i, 1);
      }
      for (const codeHash of hashes) {
        recoveryList.push({ id: crypto.randomUUID(), userId, codeHash, usedAt: null });
      }
    },
    async listUnusedRecoveryCodes(userId) {
      return recoveryList.filter((c) => c.userId === userId && !c.usedAt);
    },
    async markRecoveryCodeUsed(id) {
      const rec = recoveryList.find((c) => c.id === id);
      if (rec) rec.usedAt = new Date();
    },
  };

  const apiKeyRepo: ApiKeyRepository = {
    async create(input) {
      const rec: ApiKeyRecord = {
        id: crypto.randomUUID(),
        userId: input.userId,
        name: input.name,
        keyPrefix: input.keyPrefix,
        keyHash: input.keyHash,
        lastUsedAt: null,
        revokedAt: null,
        createdAt: new Date(),
      };
      apiKeysMap.set(rec.id, rec);
      return rec;
    },
    async listByUser(userId) {
      return [...apiKeysMap.values()].filter((k) => k.userId === userId && !k.revokedAt);
    },
    async findByHash(hash) {
      return [...apiKeysMap.values()].find((k) => k.keyHash === hash && !k.revokedAt) ?? null;
    },
    async revoke(id, userId) {
      const rec = apiKeysMap.get(id);
      if (!rec || rec.userId !== userId || rec.revokedAt) return false;
      rec.revokedAt = new Date();
      return true;
    },
  };

  const workspaceRepo: WorkspaceRepository = {
    async createWorkspace(uid, name) {
      const rec: WorkspaceRecord = {
        id: crypto.randomUUID(),
        ownerId: uid,
        name,
        createdAt: new Date(),
      };
      workspacesMap.set(rec.id, rec);
      membersList.push({ workspaceId: rec.id, userId: uid, role: 'owner', joinedAt: new Date() });
      return rec;
    },
    async listForUser(uid) {
      return membersList
        .filter((m) => m.userId === uid)
        .map((m) => ({ ...workspacesMap.get(m.workspaceId)!, role: m.role }));
    },
    async findById(wsId) {
      return workspacesMap.get(wsId) ?? null;
    },
    async addMember(wsId, uid, role) {
      membersList.push({ workspaceId: wsId, userId: uid, role, joinedAt: new Date() });
    },
    async getMemberRole(wsId, uid) {
      return membersList.find((m) => m.workspaceId === wsId && m.userId === uid)?.role ?? null;
    },
    async listMembers(wsId) {
      return membersList.filter((m) => m.workspaceId === wsId);
    },
    async updateMemberRole(wsId, uid, role) {
      const m = membersList.find((x) => x.workspaceId === wsId && x.userId === uid);
      if (!m) return false;
      m.role = role;
      return true;
    },
    async removeMember(wsId, uid) {
      const idx = membersList.findIndex((x) => x.workspaceId === wsId && x.userId === uid);
      if (idx === -1) return false;
      membersList.splice(idx, 1);
      return true;
    },
    async createInvite(input) {
      const rec: WorkspaceInviteRecord = {
        id: crypto.randomUUID(),
        ...input,
        acceptedAt: null,
      };
      invitesMap.set(rec.tokenHash, rec);
      return rec;
    },
    async findInviteByHash(hash) {
      return invitesMap.get(hash) ?? null;
    },
    async markInviteAccepted(id) {
      for (const inv of invitesMap.values()) if (inv.id === id) inv.acceptedAt = new Date();
    },
  };

  const fileRepo = {
    async findByIdForOwner(id: string, uid: string) {
      const f = filesMap.get(id);
      return f && f.ownerId === uid ? f : null;
    },
  } as unknown as FileRepository;

  const folderRepo = {
    async findByIdForOwner(): Promise<FolderRecord | null> {
      return null;
    },
  } as unknown as FolderRepository;

  const collabRepo: CollaborationRepository = {
    async createUserShare(input) {
      const rec: UserShareRecord = { id: crypto.randomUUID(), ...input, createdAt: new Date() };
      userSharesMap.set(rec.id, rec);
      return rec;
    },
    async listSharedWithUser(uid) {
      return [...userSharesMap.values()].filter((s) => s.recipientUserId === uid);
    },
    async findUserShareForResource(uid, type, resId) {
      return (
        [...userSharesMap.values()].find(
          (s) =>
            s.recipientUserId === uid &&
            s.resourceType === type &&
            (type === 'file' ? s.fileId === resId : s.folderId === resId),
        ) ?? null
      );
    },
    async findUserShareById(id, uid) {
      const s = userSharesMap.get(id);
      return s && s.ownerId === uid ? s : null;
    },
    async updateUserShareRole(id, uid, role) {
      const s = userSharesMap.get(id);
      if (!s || s.ownerId !== uid) return false;
      s.role = role;
      return true;
    },
    async deleteUserShare(id, uid) {
      const s = userSharesMap.get(id);
      if (!s || s.ownerId !== uid) return false;
      userSharesMap.delete(id);
      return true;
    },
    async createComment(fId, authorId, body) {
      const rec: FileCommentRecord = {
        id: crypto.randomUUID(),
        fileId: fId,
        authorId,
        body,
        createdAt: new Date(),
      };
      commentsList.push(rec);
      return rec;
    },
    async listComments(fId) {
      return commentsList.filter((c) => c.fileId === fId);
    },
  };

  const notifRepo: NotificationRepository = {
    async create(input) {
      const rec: NotificationRecord = {
        id: crypto.randomUUID(),
        ...input,
        isRead: false,
        createdAt: new Date(),
      };
      notificationsList.push(rec);
      return rec;
    },
    async listByUser(uid) {
      return notificationsList.filter((n) => n.userId === uid);
    },
    async markRead(id, uid) {
      const n = notificationsList.find((x) => x.id === id && x.userId === uid);
      if (!n) return false;
      n.isRead = true;
      return true;
    },
    async markAllRead(uid) {
      for (const n of notificationsList) if (n.userId === uid) n.isRead = true;
    },
  };

  const adminRepo: AdminRepository = {
    async isAdmin(uid) {
      return uid === adminId;
    },
    async getStats() {
      return {
        totalUsers: usersMap.size,
        totalFiles: filesMap.size,
        totalUsedBytes: 1024,
        quarantinedFiles: 0,
      };
    },
    async listUsers() {
      return [...usersMap.values()].map((u) => ({
        id: u.id,
        email: u.email,
        name: u.name,
        storageQuotaBytes: u.storageQuotaBytes,
        storageUsedBytes: u.storageUsedBytes,
        isAdmin: u.id === adminId,
        isSuspended: suspendedSet.has(u.id),
        createdAt: u.createdAt.toISOString(),
      }));
    },
    async setSuspended(uid, suspended) {
      if (!usersMap.has(uid)) return false;
      if (suspended) suspendedSet.add(uid);
      else suspendedSet.delete(uid);
      return true;
    },
    async setQuota(uid, quota) {
      const u = usersMap.get(uid);
      if (!u) return false;
      u.storageQuotaBytes = quota;
      return true;
    },
    async listUserStorageKeys(uid) {
      return [...filesMap.values()].filter((f) => f.ownerId === uid).map((f) => f.storageKey);
    },
    async deleteUser(uid) {
      return usersMap.delete(uid);
    },
  };

  const lifecycleRepo: AccountLifecycleRepository = {
    async exportBundle(uid) {
      const u = usersMap.get(uid);
      if (!u) return null;
      return {
        exportedAt: new Date().toISOString(),
        user: {
          id: u.id,
          email: u.email,
          name: u.name,
          storageQuotaBytes: u.storageQuotaBytes,
          storageUsedBytes: u.storageUsedBytes,
          createdAt: u.createdAt.toISOString(),
        },
        folders: [],
        files: [...filesMap.values()]
          .filter((f) => f.ownerId === uid)
          .map((f) => ({ id: f.id, name: f.name, mimeType: f.mimeType, sizeBytes: f.sizeBytes })),
        shares: [],
        activities: [],
      };
    },
    async listStorageKeys(uid) {
      return [...filesMap.values()].filter((f) => f.ownerId === uid).map((f) => f.storageKey);
    },
    async deleteUser(uid) {
      return usersMap.delete(uid);
    },
  };

  const storage = {
    deleteObject: vi.fn(async (key: string) => {
      deletedStorageKeys.push(key);
    }),
  } as unknown as StorageService;

  const totpService = createTotpService({ totpRepo, userRepo });
  const authService = createAuthService({ userRepo, refreshRepo, totpService });
  const accountSecurityService = createAccountSecurityService({
    securityRepo,
    userRepo,
    emailService,
  });
  const apiKeyService = createApiKeyService(apiKeyRepo);
  const lifecycleService = createAccountLifecycleService(lifecycleRepo, storage);
  const workspaceService = createWorkspaceService({ workspaceRepo, userRepo, emailService });
  const collabService = createCollaborationService({
    collabRepo,
    userRepo,
    fileRepo,
    folderRepo,
  });
  const notificationService = createNotificationService(notifRepo);
  const adminService = createAdminService({ adminRepo, storage });

  const app = createApp({
    authRouter: createAuthRouter(authService),
    securityRouter: createSecurityRouter(
      accountSecurityService,
      totpService,
      refreshRepo,
      apiKeyService,
      lifecycleService,
    ),
    workspaceRouter: createWorkspaceRouter(workspaceService),
    collaborationRouter: createCollaborationRouter(collabService),
    notificationRouter: createNotificationRouter(notificationService),
    adminRouter: createAdminRouter(adminService),
  });

  return {
    app,
    ownerId,
    teammateId,
    adminId,
    fileId,
    ownerToken: signAccessToken({ sub: ownerId, email: 'owner@cloudvault.app' }),
    teammateToken: signAccessToken({ sub: teammateId, email: 'teammate@cloudvault.app' }),
    adminToken: signAccessToken({ sub: adminId, email: 'admin@cloudvault.app' }),
    sentEmails,
    notificationService,
    emailService,
    deletedStorageKeys,
    apiKeyService,
  };
}

describe('Phase 10 – Collaboration, Accounts, and Release 2.0', () => {
  it('handles email verification, password reset, TOTP 2FA login, recovery codes, and session revoke', async () => {
    const ctx = await createPhase10Context();

    // Email verification request & single-use confirm
    const verReq = await request(ctx.app)
      .post('/api/security/verify-email/request')
      .set('Authorization', `Bearer ${ctx.ownerToken}`);
    expect(verReq.status).toBe(200);
    expect(ctx.sentEmails).toHaveLength(1);

    const verConfirm = await request(ctx.app)
      .post('/api/security/verify-email/confirm')
      .send({ token: verReq.body.token });
    expect(verConfirm.status).toBe(200);

    // Reusing verification token fails
    const verReuse = await request(ctx.app)
      .post('/api/security/verify-email/confirm')
      .send({ token: verReq.body.token });
    expect(verReuse.status).toBe(400);

    // TOTP setup & enable
    const setup = await request(ctx.app)
      .post('/api/security/totp/setup')
      .set('Authorization', `Bearer ${ctx.ownerToken}`);
    expect(setup.status).toBe(200);
    const validCode = generateTotpCode(setup.body.secret);

    const enable = await request(ctx.app)
      .post('/api/security/totp/enable')
      .set('Authorization', `Bearer ${ctx.ownerToken}`)
      .send({ code: validCode });
    expect(enable.status).toBe(200);
    expect(enable.body.recoveryCodes).toHaveLength(8);

    // Login without totpCode returns 403 TOTP_REQUIRED
    const loginBlocked = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'owner@cloudvault.app', password: 'Password123!' });
    expect(loginBlocked.status).toBe(403);
    expect(loginBlocked.body.error.code).toBe('TOTP_REQUIRED');

    // Login with recovery code succeeds and consumes code
    const loginRecovery = await request(ctx.app).post('/api/auth/login').send({
      email: 'owner@cloudvault.app',
      password: 'Password123!',
      totpCode: enable.body.recoveryCodes[0],
    });
    expect(loginRecovery.status).toBe(200);

    // Active sessions list & revoke
    const sessions = await request(ctx.app)
      .get('/api/security/sessions')
      .set('Authorization', `Bearer ${ctx.ownerToken}`);
    expect(sessions.body.sessions).toHaveLength(1);

    const revoke = await request(ctx.app)
      .delete(`/api/security/sessions/${sessions.body.sessions[0].id}`)
      .set('Authorization', `Bearer ${ctx.ownerToken}`);
    expect(revoke.status).toBe(200);

    // Password reset flow
    const resetReq = await request(ctx.app)
      .post('/api/security/password-reset/request')
      .send({ email: 'owner@cloudvault.app' });
    expect(resetReq.status).toBe(200);
    const resetConfirm = await request(ctx.app)
      .post('/api/security/password-reset/confirm')
      .send({ token: resetReq.body.token, newPassword: 'NewPassword456!' });
    expect(resetConfirm.status).toBe(200);
  });

  it('supports workspaces, email invites, user shares, role checks, comments, and notifications', async () => {
    const ctx = await createPhase10Context();

    // Create workspace & invite teammate
    const ws = await request(ctx.app)
      .post('/api/workspaces')
      .set('Authorization', `Bearer ${ctx.ownerToken}`)
      .send({ name: 'Engineering' });
    expect(ws.status).toBe(201);
    const wsId = ws.body.workspace.id as string;

    const invite = await request(ctx.app)
      .post(`/api/workspaces/${wsId}/invites`)
      .set('Authorization', `Bearer ${ctx.ownerToken}`)
      .send({ email: 'teammate@cloudvault.app', role: 'editor' });
    expect(invite.status).toBe(201);

    const accept = await request(ctx.app)
      .post('/api/workspaces/invites/accept')
      .set('Authorization', `Bearer ${ctx.teammateToken}`)
      .send({ token: invite.body.token });
    expect(accept.status).toBe(200);
    expect(accept.body.role).toBe('editor');

    // Non-owner teammate cannot demote/change roles (403)
    const forbiddenRoleUpdate = await request(ctx.app)
      .patch(`/api/workspaces/${wsId}/members/${ctx.ownerId}`)
      .set('Authorization', `Bearer ${ctx.teammateToken}`)
      .send({ role: 'viewer' });
    expect(forbiddenRoleUpdate.status).toBe(403);

    // Share file with teammate, view Shared with me, and comment
    const shareRes = await request(ctx.app)
      .post('/api/collaboration/share')
      .set('Authorization', `Bearer ${ctx.ownerToken}`)
      .send({
        recipientEmail: 'teammate@cloudvault.app',
        resourceType: 'file',
        resourceId: ctx.fileId,
        role: 'viewer',
      });
    expect(shareRes.status).toBe(201);

    const sharedWithMe = await request(ctx.app)
      .get('/api/collaboration/shared-with-me')
      .set('Authorization', `Bearer ${ctx.teammateToken}`);
    expect(sharedWithMe.body.items).toHaveLength(1);

    const commentRes = await request(ctx.app)
      .post(`/api/collaboration/files/${ctx.fileId}/comments`)
      .set('Authorization', `Bearer ${ctx.teammateToken}`)
      .send({ body: 'Looks great!' });
    expect(commentRes.status).toBe(201);

    // Notifications + email digest job
    await ctx.notificationService.notify({
      userId: ctx.ownerId,
      type: 'comment',
      title: 'New comment on team-plan.pdf',
      body: 'Teammate commented on your file.',
    });
    const notifList = await request(ctx.app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${ctx.ownerToken}`);
    expect(notifList.body.notifications).toHaveLength(1);

    const digest = await runEmailDigestJob({
      loadUnreadSummaries: async () => [
        {
          userId: ctx.ownerId,
          email: 'owner@cloudvault.app',
          unreadCount: 1,
          titles: ['New comment'],
        },
      ],
      emailService: ctx.emailService,
    });
    expect(digest.sentCount).toBe(1);
  });

  it('enforces admin permissions, API keys, account export, and account deletion with storage cleanup', async () => {
    const ctx = await createPhase10Context();

    // Non-admin blocked from /api/admin/stats
    const nonAdmin = await request(ctx.app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${ctx.ownerToken}`);
    expect(nonAdmin.status).toBe(403);

    // Admin views stats & updates teammate quota
    const stats = await request(ctx.app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${ctx.adminToken}`);
    expect(stats.status).toBe(200);
    expect(stats.body.totalUsers).toBe(3);

    const quotaUpdate = await request(ctx.app)
      .patch(`/api/admin/users/${ctx.teammateId}/quota`)
      .set('Authorization', `Bearer ${ctx.adminToken}`)
      .send({ quotaBytes: 999999 });
    expect(quotaUpdate.status).toBe(200);

    // API keys create, verify, revoke
    const keyRes = await request(ctx.app)
      .post('/api/security/api-keys')
      .set('Authorization', `Bearer ${ctx.ownerToken}`)
      .send({ name: 'CI Backup Key' });
    expect(keyRes.status).toBe(201);
    const verified = await ctx.apiKeyService.verifyRawKey(keyRes.body.secretKey);
    expect(verified?.userId).toBe(ctx.ownerId);

    const revokeKey = await request(ctx.app)
      .delete(`/api/security/api-keys/${keyRes.body.apiKey.id}`)
      .set('Authorization', `Bearer ${ctx.ownerToken}`);
    expect(revokeKey.status).toBe(200);

    // Account data export & deletion with S3 object cleanup
    const exportRes = await request(ctx.app)
      .get('/api/security/account/export')
      .set('Authorization', `Bearer ${ctx.ownerToken}`);
    expect(exportRes.status).toBe(200);
    expect(exportRes.body.files).toHaveLength(1);

    const delRes = await request(ctx.app)
      .delete('/api/security/account')
      .set('Authorization', `Bearer ${ctx.ownerToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.deletedObjects).toBe(1);
    expect(ctx.deletedStorageKeys).toContain('u/team-plan.pdf');
  });
});
