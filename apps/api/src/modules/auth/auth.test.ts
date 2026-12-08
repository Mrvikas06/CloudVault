import crypto from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import type { RefreshTokenRecord, UserRecord } from '../../db/schema/users.js';
import type { UserRepository } from '../users/user.repository.js';
import type { RefreshTokenRepository } from './auth.repository.js';
import { createAuthRouter } from './auth.routes.js';
import { createAuthService } from './auth.service.js';

function createInMemoryRepos() {
  const usersMap = new Map<string, UserRecord>();
  const tokensMap = new Map<string, RefreshTokenRecord>();

  const userRepo: UserRepository = {
    async findByEmail(email) {
      for (const user of usersMap.values()) {
        if (user.email === email) return user;
      }
      return null;
    },
    async findById(id) {
      return usersMap.get(id) ?? null;
    },
    async create(input) {
      const now = new Date();
      const record: UserRecord = {
        id: crypto.randomUUID(),
        email: input.email,
        name: input.name,
        passwordHash: input.passwordHash,
        storageQuotaBytes: 5 * 1024 * 1024 * 1024,
        storageUsedBytes: 0,
        createdAt: now,
        updatedAt: now,
      };
      usersMap.set(record.id, record);
      return record;
    },
    async incrementStorageUsed(userId, deltaBytes) {
      const user = usersMap.get(userId);
      if (user) {
        user.storageUsedBytes += deltaBytes;
      }
    },
    async setStorageUsed(userId, usedBytes) {
      const user = usersMap.get(userId);
      if (user) {
        user.storageUsedBytes = Math.max(0, usedBytes);
      }
    },
  };

  const refreshRepo: RefreshTokenRepository = {
    async create(input) {
      const record: RefreshTokenRecord = {
        id: crypto.randomUUID(),
        userId: input.userId,
        tokenHash: input.tokenHash,
        familyId: input.familyId,
        expiresAt: input.expiresAt,
        revokedAt: null,
        createdAt: new Date(),
      };
      tokensMap.set(record.id, record);
      return record;
    },
    async findByTokenHash(tokenHash) {
      for (const token of tokensMap.values()) {
        if (token.tokenHash === tokenHash) return token;
      }
      return null;
    },
    async revokeById(id) {
      const token = tokensMap.get(id);
      if (token && !token.revokedAt) {
        token.revokedAt = new Date();
      }
    },
    async revokeFamily(familyId) {
      const now = new Date();
      for (const token of tokensMap.values()) {
        if (token.familyId === familyId && !token.revokedAt) {
          token.revokedAt = now;
        }
      }
    },
    async revokeByTokenHash(tokenHash) {
      for (const token of tokensMap.values()) {
        if (token.tokenHash === tokenHash && !token.revokedAt) {
          token.revokedAt = new Date();
        }
      }
    },
  };

  return { userRepo, refreshRepo };
}

function createTestApp(rateLimitMax?: number) {
  const { userRepo, refreshRepo } = createInMemoryRepos();
  const authService = createAuthService({ userRepo, refreshRepo });
  const authRouter = createAuthRouter(
    authService,
    rateLimitMax !== undefined ? { max: rateLimitMax, windowMs: 60_000 } : undefined,
  );
  return createApp({ authRouter });
}

function extractCookie(
  setCookieHeader: string | string[] | undefined,
  name: string,
): string | undefined {
  if (!setCookieHeader) return undefined;
  const list = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader];
  return list.find((c) => c.startsWith(`${name}=`));
}

describe('Auth API', () => {
  it('registers a user, issues access token and httpOnly refresh cookie, and rejects duplicates', async () => {
    const app = createTestApp();

    const res = await request(app).post('/api/auth/register').send({
      name: 'Alex Rivera',
      email: 'alex@example.com',
      password: 'Password123',
    });

    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe('alex@example.com');
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(typeof res.body.accessToken).toBe('string');

    const cookie = extractCookie(res.headers['set-cookie'], 'cv_refresh_token');
    expect(cookie).toBeDefined();
    expect(cookie).toContain('HttpOnly');

    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Alex Rivera',
      email: 'alex@example.com',
      password: 'Password123',
    });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('validates registration payload with Zod', async () => {
    const app = createTestApp();
    const res = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: 'short',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('logs in with valid credentials and rejects invalid credentials', async () => {
    const app = createTestApp();
    await request(app).post('/api/auth/register').send({
      name: 'Alex Rivera',
      email: 'alex@example.com',
      password: 'Password123',
    });

    const badRes = await request(app).post('/api/auth/login').send({
      email: 'alex@example.com',
      password: 'WrongPassword1',
    });
    expect(badRes.status).toBe(401);
    expect(badRes.body.error.code).toBe('INVALID_CREDENTIALS');

    const okRes = await request(app).post('/api/auth/login').send({
      email: 'alex@example.com',
      password: 'Password123',
    });
    expect(okRes.status).toBe(200);
    expect(typeof okRes.body.accessToken).toBe('string');
    expect(extractCookie(okRes.headers['set-cookie'], 'cv_refresh_token')).toBeDefined();
  });

  it('rotates refresh tokens and revokes the token family on reuse', async () => {
    const app = createTestApp();
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Alex Rivera',
      email: 'alex@example.com',
      password: 'Password123',
    });

    const firstCookie = extractCookie(regRes.headers['set-cookie'], 'cv_refresh_token');
    expect(firstCookie).toBeDefined();

    // Rotate once
    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', firstCookie as string);
    expect(refreshRes.status).toBe(200);
    expect(typeof refreshRes.body.accessToken).toBe('string');

    const secondCookie = extractCookie(refreshRes.headers['set-cookie'], 'cv_refresh_token');
    expect(secondCookie).toBeDefined();
    expect(secondCookie).not.toBe(firstCookie);

    // Reuse of firstCookie must fail and revoke the whole family
    const reuseRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', firstCookie as string);
    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.error.code).toBe('REFRESH_TOKEN_REUSED');

    // Second cookie from the same family must now also be revoked
    const revokedFamilyRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', secondCookie as string);
    expect(revokedFamilyRes.status).toBe(401);
  });

  it('returns current user on GET /api/auth/me and rejects unauthenticated requests', async () => {
    const app = createTestApp();
    const unauthRes = await request(app).get('/api/auth/me');
    expect(unauthRes.status).toBe(401);

    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Alex Rivera',
      email: 'alex@example.com',
      password: 'Password123',
    });

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${regRes.body.accessToken as string}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('alex@example.com');
  });

  it('logs out, revokes refresh token, and clears cookie', async () => {
    const app = createTestApp();
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Alex Rivera',
      email: 'alex@example.com',
      password: 'Password123',
    });

    const cookie = extractCookie(regRes.headers['set-cookie'], 'cv_refresh_token') as string;
    const logoutRes = await request(app).post('/api/auth/logout').set('Cookie', cookie);
    expect(logoutRes.status).toBe(204);

    const afterLogoutRefresh = await request(app).post('/api/auth/refresh').set('Cookie', cookie);
    expect(afterLogoutRefresh.status).toBe(401);
  });

  it('rate limits auth endpoints when threshold is exceeded', async () => {
    const app = createTestApp(2);

    await request(app).post('/api/auth/login').send({ email: 'a@b.com', password: '123' });
    await request(app).post('/api/auth/login').send({ email: 'a@b.com', password: '123' });
    const limitedRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'a@b.com', password: '123' });

    expect(limitedRes.status).toBe(429);
    expect(limitedRes.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
  });
});
