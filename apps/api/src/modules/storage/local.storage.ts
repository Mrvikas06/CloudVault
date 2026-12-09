import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { type Readable } from 'node:stream';
import { config } from '../../config/index.js';
import {
  type ListedObject,
  type MultipartPart,
  type ObjectMetadata,
  type StorageService,
} from './storage.service.js';

const DEFAULT_EXPIRY_SECONDS = 15 * 60;

export interface LocalStorageTokenPayload {
  key: string;
  op: 'put' | 'get';
  exp: number;
  fileName?: string;
  mimeType?: string;
  inline?: boolean;
  uploadId?: string;
  partNumber?: number;
}

export function resolveLocalStoragePath(key: string, baseDir = config.storage.localDir): string {
  const root = path.resolve(baseDir);
  const normalizedKey = key.replace(/^\/+/, '');
  const target = path.resolve(root, normalizedKey);
  if (!target.startsWith(root + path.sep) && target !== root) {
    throw new Error('Invalid local storage key path');
  }
  return target;
}

export function signLocalStorageToken(payload: LocalStorageTokenPayload): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', config.auth.jwtSecret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyLocalStorageToken(token: string): LocalStorageTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  if (!data || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', config.auth.jwtSecret)
    .update(data)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(data, 'base64url').toString('utf8'),
    ) as LocalStorageTokenPayload;
    if (!parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function buildLocalUrl(token: string): string {
  return `http://localhost:${config.port}/api/storage/local?token=${encodeURIComponent(token)}`;
}

async function walkDirectory(dir: string, root: string, results: ListedObject[]): Promise<void> {
  const entries = await fsp.readdir(dir, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '.multipart') continue;
      await walkDirectory(fullPath, root, results);
    } else if (entry.isFile()) {
      const stat = await fsp.stat(fullPath);
      const relKey = path.relative(root, fullPath).split(path.sep).join('/');
      results.push({
        key: relKey,
        size: stat.size,
        lastModified: stat.mtime,
      });
    }
  }
}

export const localStorageService: StorageService = {
  async getPresignedUploadUrl({ key, contentType, expiresInSeconds }) {
    const token = signLocalStorageToken({
      key,
      op: 'put',
      mimeType: contentType,
      exp: Date.now() + (expiresInSeconds ?? DEFAULT_EXPIRY_SECONDS) * 1000,
    });
    return buildLocalUrl(token);
  },

  async getPresignedDownloadUrl({ key, fileName, expiresInSeconds }) {
    const token = signLocalStorageToken({
      key,
      op: 'get',
      fileName,
      inline: false,
      exp: Date.now() + (expiresInSeconds ?? DEFAULT_EXPIRY_SECONDS) * 1000,
    });
    return buildLocalUrl(token);
  },

  async getPresignedPreviewUrl({ key, mimeType, expiresInSeconds }) {
    const token = signLocalStorageToken({
      key,
      op: 'get',
      mimeType,
      inline: true,
      exp: Date.now() + (expiresInSeconds ?? DEFAULT_EXPIRY_SECONDS) * 1000,
    });
    return buildLocalUrl(token);
  },

  async headObject(key): Promise<ObjectMetadata | null> {
    try {
      const filePath = resolveLocalStoragePath(key);
      const stat = await fsp.stat(filePath);
      return {
        size: stat.size,
        contentType: 'application/octet-stream',
        etag: `"${stat.size}-${Math.floor(stat.mtimeMs)}"`,
      };
    } catch {
      return null;
    }
  },

  async getObjectStream(key): Promise<Readable> {
    const filePath = resolveLocalStoragePath(key);
    return fs.createReadStream(filePath);
  },

  async getObjectBuffer(key, maxBytes): Promise<Buffer> {
    const filePath = resolveLocalStoragePath(key);
    const buf = await fsp.readFile(filePath);
    return maxBytes ? buf.subarray(0, maxBytes) : buf;
  },

  async putObjectBuffer({ key, body }) {
    const filePath = resolveLocalStoragePath(key);
    await fsp.mkdir(path.dirname(filePath), { recursive: true });
    await fsp.writeFile(filePath, body);
  },

  async copyObject(sourceKey, destKey) {
    const srcPath = resolveLocalStoragePath(sourceKey);
    const destPath = resolveLocalStoragePath(destKey);
    await fsp.mkdir(path.dirname(destPath), { recursive: true });
    await fsp.copyFile(srcPath, destPath);
  },

  async deleteObject(key) {
    const filePath = resolveLocalStoragePath(key);
    await fsp.unlink(filePath).catch(() => undefined);
  },

  async listObjects(prefix) {
    const root = path.resolve(config.storage.localDir);
    const results: ListedObject[] = [];
    await walkDirectory(root, root, results);
    if (!prefix) return results;
    return results.filter((item) => item.key.startsWith(prefix));
  },

  async createMultipartUpload() {
    const uploadId = crypto.randomUUID();
    const partDir = resolveLocalStoragePath(`.multipart/${uploadId}`);
    await fsp.mkdir(partDir, { recursive: true });
    return { uploadId };
  },

  async getPresignedPartUrl({ key, uploadId, partNumber, expiresInSeconds }) {
    const token = signLocalStorageToken({
      key,
      op: 'put',
      uploadId,
      partNumber,
      exp: Date.now() + (expiresInSeconds ?? DEFAULT_EXPIRY_SECONDS) * 1000,
    });
    return buildLocalUrl(token);
  },

  async completeMultipartUpload({
    key,
    uploadId,
    parts,
  }: {
    key: string;
    uploadId: string;
    parts: MultipartPart[];
  }) {
    const destPath = resolveLocalStoragePath(key);
    await fsp.mkdir(path.dirname(destPath), { recursive: true });
    const sorted = [...parts].sort((a, b) => a.partNumber - b.partNumber);
    const chunks: Buffer[] = [];
    for (const part of sorted) {
      const partPath = resolveLocalStoragePath(`.multipart/${uploadId}/part-${part.partNumber}`);
      chunks.push(await fsp.readFile(partPath));
    }
    await fsp.writeFile(destPath, Buffer.concat(chunks));
    const partDir = resolveLocalStoragePath(`.multipart/${uploadId}`);
    await fsp.rm(partDir, { recursive: true, force: true }).catch(() => undefined);
  },

  async abortMultipartUpload({ uploadId }) {
    const partDir = resolveLocalStoragePath(`.multipart/${uploadId}`);
    await fsp.rm(partDir, { recursive: true, force: true }).catch(() => undefined);
  },
};
