import crypto from 'node:crypto';
import type { Job } from 'bullmq';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import type { FileRecord } from '../db/schema/files.js';
import { signAccessToken } from '../lib/jwt.js';
import type { FileRepository } from '../modules/files/file.repository.js';
import { createFileRouter } from '../modules/files/file.routes.js';
import { createFileService } from '../modules/files/file.service.js';
import type { StorageService } from '../modules/storage/storage.service.js';
import type { UserRepository } from '../modules/users/user.repository.js';
import { moveToDeadLetterQueue } from './dlq.js';
import { runConsistencyCheckJob } from './processors/consistency-checker.js';
import { detectMagicBytes, isMagicMimeCompatible } from './processors/magic-bytes.js';
import { runMalwareScanJob } from './processors/malware-scan.js';
import { runOrphanCleanupJob } from './processors/orphan-cleanup.js';
import { runThumbnailJob } from './processors/thumbnail.js';
import { runUploadValidationJob } from './processors/upload-validation.js';
import { createQueueDashboardRouter } from './queue-dashboard.routes.js';
import { getJobOptions } from './queues.js';

// Minimal valid 1x1 PNG buffer
const TINY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

function createMockFileRecord(overrides: Partial<FileRecord> = {}): FileRecord {
  return {
    id: crypto.randomUUID(),
    ownerId: crypto.randomUUID(),
    folderId: null,
    name: 'sample.png',
    storageKey: 'u/sample.png',
    mimeType: 'image/png',
    sizeBytes: TINY_PNG_BUFFER.length,
    contentHash: null,
    thumbnailKey: null,
    status: 'ready',
    scanStatus: 'pending',
    isQuarantined: false,
    isStarred: false,
    colorLabel: 'none',
    isDeleted: false,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('Phase 7 – Background Jobs and Hardening', () => {
  it('validates magic bytes and rejects executable or spoofed uploads', async () => {
    const exeHeader = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
    expect(detectMagicBytes(exeHeader).isDangerousExecutable).toBe(true);

    const pngDetected = detectMagicBytes(TINY_PNG_BUFFER);
    expect(pngDetected.mimeType).toBe('image/png');
    expect(isMagicMimeCompatible('image/png', pngDetected.mimeType)).toBe(true);
    expect(isMagicMimeCompatible('application/pdf', pngDetected.mimeType)).toBe(false);

    const file = createMockFileRecord({ mimeType: 'application/pdf', sizeBytes: exeHeader.length });
    const markFailed = vi.fn().mockResolvedValue(undefined);
    const deleteObject = vi.fn().mockResolvedValue(undefined);

    const fileRepo: FileRepository = {
      async create() {
        return file;
      },
      async findByIdForOwner(id, ownerId) {
        return id === file.id && ownerId === file.ownerId ? file : null;
      },
      async listReadyByOwner() {
        return [];
      },
      async listReadyByOwnerInFolder() {
        return [];
      },
      async markReady() {
        return file;
      },
      markFailed,
      async rename() {
        return null;
      },
      async moveMany() {
        return;
      },
      async findStalePending() {
        return [];
      },
    };

    const storage: StorageService = {
      async getPresignedUploadUrl() {
        return '';
      },
      async getPresignedDownloadUrl() {
        return '';
      },
      async getPresignedPreviewUrl() {
        return '';
      },
      async headObject() {
        return { size: exeHeader.length, contentType: 'application/pdf', etag: 'e1' };
      },
      async getObjectBuffer() {
        return exeHeader;
      },
      deleteObject,
      async listObjects() {
        return [];
      },
      async createMultipartUpload() {
        return { uploadId: 'u1' };
      },
      async getPresignedPartUrl() {
        return '';
      },
      async completeMultipartUpload() {
        return;
      },
      async abortMultipartUpload() {
        return;
      },
    };

    const result = await runUploadValidationJob(
      {
        fileId: file.id,
        ownerId: file.ownerId,
        storageKey: file.storageKey,
        mimeType: file.mimeType,
        fileName: file.name,
      },
      { fileRepo, storage },
    );

    expect(result).toEqual({ valid: false, reason: 'MAGIC_BYTE_MISMATCH' });
    expect(markFailed).toHaveBeenCalledWith(file.id);
    expect(deleteObject).toHaveBeenCalledWith(file.storageKey);
  });

  it('generates WebP thumbnails for images using sharp', async () => {
    const file = createMockFileRecord();
    const updateThumbnailKey = vi.fn().mockResolvedValue(undefined);
    const putObjectBuffer = vi.fn().mockResolvedValue(undefined);

    const fileRepo = { updateThumbnailKey } as unknown as FileRepository;
    const storage = {
      getObjectBuffer: vi.fn().mockResolvedValue(TINY_PNG_BUFFER),
      putObjectBuffer,
    } as unknown as StorageService;

    const result = await runThumbnailJob(
      {
        fileId: file.id,
        ownerId: file.ownerId,
        storageKey: file.storageKey,
        mimeType: 'image/png',
        fileName: 'sample.png',
      },
      { fileRepo, storage },
    );

    expect(result.generated).toBe(true);
    expect(result.thumbnailKey).toBe('u/sample.png.thumb.webp');
    expect(putObjectBuffer).toHaveBeenCalledWith(
      expect.objectContaining({
        key: 'u/sample.png.thumb.webp',
        contentType: 'image/webp',
      }),
    );
    expect(updateThumbnailKey).toHaveBeenCalledWith(file.id, 'u/sample.png.thumb.webp');
  });

  it('runs malware scan and quarantines infected files', async () => {
    const file = createMockFileRecord();
    const updateScanStatus = vi.fn().mockResolvedValue(undefined);
    const fileRepo = { updateScanStatus } as unknown as FileRepository;
    const storage = {
      getObjectBuffer: vi.fn().mockResolvedValue(Buffer.from('EICAR-TEST-FILE')),
    } as unknown as StorageService;

    const infectedRes = await runMalwareScanJob(
      {
        fileId: file.id,
        ownerId: file.ownerId,
        storageKey: file.storageKey,
        mimeType: 'text/plain',
        fileName: 'eicar.txt',
      },
      {
        fileRepo,
        storage,
        scanBuffer: async () => ({ clean: false, signature: 'Eicar-Test-Signature' }),
      },
    );

    expect(infectedRes).toEqual({ status: 'infected', signature: 'Eicar-Test-Signature' });
    expect(updateScanStatus).toHaveBeenCalledWith(file.id, 'infected', true);
  });

  it('configures retry options and moves exhausted jobs to DLQ', async () => {
    expect(getJobOptions('malware-scan').attempts).toBe(4);
    const add = vi.fn().mockResolvedValue(undefined);

    const earlyFail = await moveToDeadLetterQueue(
      'file-jobs',
      {
        id: 'j1',
        name: 'malware-scan',
        data: { fileId: 'f1' },
        attemptsMade: 1,
        opts: { attempts: 3 },
      } as unknown as Job,
      new Error('transient'),
      { add },
    );
    expect(earlyFail).toBe(false);
    expect(add).not.toHaveBeenCalled();

    const exhaustedFail = await moveToDeadLetterQueue(
      'file-jobs',
      {
        id: 'j1',
        name: 'malware-scan',
        data: { fileId: 'f1' },
        attemptsMade: 3,
        opts: { attempts: 3 },
      } as unknown as Job,
      new Error('clamav unreachable'),
      { add },
    );
    expect(exhaustedFail).toBe(true);
    expect(add).toHaveBeenCalledWith(
      'dlq:malware-scan',
      expect.objectContaining({
        originalQueue: 'file-jobs',
        jobName: 'malware-scan',
        failedReason: 'clamav unreachable',
      }),
    );
  });

  it('cleans orphan objects and checks DB-vs-storage consistency', async () => {
    const oldDate = new Date(Date.now() - 48 * 60 * 60 * 1000);
    const stalePending = createMockFileRecord({
      status: 'pending',
      storageKey: 'u/stale.bin',
      createdAt: oldDate,
    });
    const readyFile = createMockFileRecord({
      status: 'ready',
      storageKey: 'u/valid.png',
      sizeBytes: 500,
    });
    const missingFile = createMockFileRecord({
      status: 'ready',
      storageKey: 'u/missing.png',
      sizeBytes: 300,
    });

    const markFailed = vi.fn().mockResolvedValue(undefined);
    const deleteObject = vi.fn().mockResolvedValue(undefined);

    const fileRepo = {
      findStalePending: vi.fn().mockResolvedValue([stalePending]),
      markFailed,
      listAllStorageKeys: vi.fn().mockResolvedValue([readyFile.storageKey, missingFile.storageKey]),
      listAllReady: vi.fn().mockResolvedValue([readyFile, missingFile]),
    } as unknown as FileRepository;

    const storage = {
      deleteObject,
      listObjects: vi.fn().mockResolvedValue([
        { key: 'u/valid.png', size: 250, lastModified: oldDate },
        { key: 'u/orphan.bin', size: 99, lastModified: oldDate },
      ]),
    } as unknown as StorageService;

    const orphanRes = await runOrphanCleanupJob({ fileRepo, storage, staleHours: 24 });
    expect(orphanRes).toEqual({ cleanedPendingFiles: 1, deletedOrphanObjects: 1 });
    expect(deleteObject).toHaveBeenCalledWith('u/stale.bin');
    expect(deleteObject).toHaveBeenCalledWith('u/orphan.bin');

    const consistency = await runConsistencyCheckJob({ fileRepo, storage });
    expect(consistency.checkedFiles).toBe(2);
    expect(consistency.missingInStorage).toEqual([missingFile.id]);
    expect(consistency.sizeMismatches).toEqual([
      { fileId: readyFile.id, dbSize: 500, storageSize: 250 },
    ]);
    expect(consistency.untrackedInDb).toEqual(['u/orphan.bin']);
  });

  it('enforces security headers, strict CORS, sanitization, quarantine blocks, upload limits, and queue dashboard', async () => {
    const ownerId = crypto.randomUUID();
    const token = signAccessToken({ sub: ownerId, email: 'sec@cloudvault.test' });
    const quarantinedFile = createMockFileRecord({
      ownerId,
      isQuarantined: true,
      scanStatus: 'infected',
    });

    const fileRepo = {
      findByIdForOwner: vi.fn().mockResolvedValue(quarantinedFile),
      create: vi.fn().mockResolvedValue(quarantinedFile),
    } as unknown as FileRepository;
    const userRepo = {
      findById: vi.fn().mockResolvedValue({
        id: ownerId,
        email: 'sec@cloudvault.test',
        name: 'Sec User',
        passwordHash: 'h',
        storageQuotaBytes: 100000,
        storageUsedBytes: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    } as unknown as UserRepository;
    const storage = {
      getPresignedUploadUrl: vi.fn().mockResolvedValue('https://s3.local/up'),
    } as unknown as StorageService;

    const fileService = createFileService({ fileRepo, userRepo, storage });
    const app = createApp({
      fileRouter: createFileRouter(fileService, { windowMs: 60000, max: 1 }),
      jobsRouter: createQueueDashboardRouter(async () => ({
        queues: [{ name: 'file-jobs', waiting: 1, active: 0, completed: 4, failed: 0, delayed: 0 }],
        deadLetterCount: 0,
      })),
    });

    // Security headers & queue dashboard
    const jobsRes = await request(app).get('/api/jobs').set('Authorization', `Bearer ${token}`);
    expect(jobsRes.status).toBe(200);
    expect(jobsRes.headers['x-content-type-options']).toBe('nosniff');
    expect(jobsRes.headers['x-frame-options']).toBe('DENY');
    expect(jobsRes.headers['x-powered-by']).toBeUndefined();
    expect(jobsRes.body.queues).toHaveLength(1);

    // Strict CORS rejects unknown origin
    const corsRes = await request(app).get('/api/health').set('Origin', 'https://evil.example.com');
    expect(corsRes.status).toBe(403);

    // Quarantined file download blocked
    const dlRes = await request(app)
      .get(`/api/files/${quarantinedFile.id}/download`)
      .set('Authorization', `Bearer ${token}`);
    expect(dlRes.status).toBe(403);
    expect(dlRes.body.error.code).toBe('FILE_QUARANTINED');

    // Upload abuse rate limit triggers on 2nd request
    const firstUp = await request(app)
      .post('/api/files/presign')
      .set('Authorization', `Bearer ${token}`)
      .send({ fileName: 'ok.txt\u0000', mimeType: 'text/plain', sizeBytes: 10 });
    expect(firstUp.status).toBe(201);

    const secondUp = await request(app)
      .post('/api/files/presign')
      .set('Authorization', `Bearer ${token}`)
      .send({ fileName: 'ok2.txt', mimeType: 'text/plain', sizeBytes: 10 });
    expect(secondUp.status).toBe(429);
    expect(secondUp.body.error.code).toBe('UPLOAD_RATE_LIMIT_EXCEEDED');
  });
});
