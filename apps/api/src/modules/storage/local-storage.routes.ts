import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import { AppError } from '../../middleware/error-handler.js';
import { resolveLocalStoragePath, verifyLocalStorageToken } from './local.storage.js';

export function createLocalStorageRouter(): Router {
  const router = Router();

  router.put('/local', async (req, res, next) => {
    try {
      const rawToken = typeof req.query.token === 'string' ? req.query.token : '';
      const payload = verifyLocalStorageToken(rawToken);
      if (!payload || payload.op !== 'put') {
        throw new AppError(403, 'INVALID_UPLOAD_TOKEN', 'Invalid or expired upload URL');
      }

      const targetPath =
        payload.uploadId && payload.partNumber
          ? resolveLocalStoragePath(`.multipart/${payload.uploadId}/part-${payload.partNumber}`)
          : resolveLocalStoragePath(payload.key);

      await fsp.mkdir(path.dirname(targetPath), { recursive: true });

      const writeStream = fs.createWriteStream(targetPath);
      const hash = crypto.createHash('md5');

      await new Promise<void>((resolve, reject) => {
        req.on('data', (chunk: Buffer) => hash.update(chunk));
        req.on('error', reject);
        writeStream.on('error', reject);
        writeStream.on('finish', resolve);
        req.pipe(writeStream);
      });

      const etag = `"${hash.digest('hex')}"`;
      res.setHeader('ETag', etag);
      res.setHeader('Access-Control-Expose-Headers', 'ETag');
      res.status(200).end();
    } catch (err) {
      next(err);
    }
  });

  router.get('/local', async (req, res, next) => {
    try {
      const rawToken = typeof req.query.token === 'string' ? req.query.token : '';
      const payload = verifyLocalStorageToken(rawToken);
      if (!payload || payload.op !== 'get') {
        throw new AppError(403, 'INVALID_DOWNLOAD_TOKEN', 'Invalid or expired download URL');
      }

      const filePath = resolveLocalStoragePath(payload.key);
      const stat = await fsp.stat(filePath).catch(() => null);
      if (!stat || !stat.isFile()) {
        throw new AppError(404, 'OBJECT_NOT_FOUND', 'File not found in local storage');
      }

      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      if (payload.mimeType) {
        res.setHeader('Content-Type', payload.mimeType);
      }
      if (payload.inline) {
        res.setHeader('Content-Disposition', 'inline');
      } else if (payload.fileName) {
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${encodeURIComponent(payload.fileName)}"`,
        );
      }
      res.setHeader('Content-Length', String(stat.size));

      fs.createReadStream(filePath).pipe(res);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export const localStorageRouter: Router = createLocalStorageRouter();
