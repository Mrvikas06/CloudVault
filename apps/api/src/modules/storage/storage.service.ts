import { type Readable } from 'node:stream';
import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CopyObjectCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  UploadPartCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { config } from '../../config/index.js';
import { localStorageService } from './local.storage.js';
import { s3Client, s3PresignClient } from './s3.client.js';

export interface PresignUploadParams {
  key: string;
  contentType: string;
  contentLength: number;
  expiresInSeconds?: number;
}

export interface PresignDownloadParams {
  key: string;
  fileName: string;
  expiresInSeconds?: number;
}

export interface ObjectMetadata {
  size: number;
  contentType: string | null;
  etag: string | null;
}

export interface ListedObject {
  key: string;
  size: number;
  lastModified: Date | null;
}

export interface MultipartPart {
  partNumber: number;
  etag: string;
}

export interface StorageService {
  getPresignedUploadUrl(params: PresignUploadParams): Promise<string>;
  getPresignedDownloadUrl(params: PresignDownloadParams): Promise<string>;
  getPresignedPreviewUrl(params: {
    key: string;
    mimeType: string;
    expiresInSeconds?: number;
  }): Promise<string>;
  headObject(key: string): Promise<ObjectMetadata | null>;
  getObjectStream?(key: string): Promise<Readable>;
  getObjectBuffer?(key: string, maxBytes?: number): Promise<Buffer>;
  putObjectBuffer?(params: { key: string; body: Buffer; contentType: string }): Promise<void>;
  copyObject?(sourceKey: string, destKey: string): Promise<void>;
  deleteObject(key: string): Promise<void>;
  listObjects(prefix: string): Promise<ListedObject[]>;
  createMultipartUpload(params: {
    key: string;
    contentType: string;
  }): Promise<{ uploadId: string }>;
  getPresignedPartUrl(params: {
    key: string;
    uploadId: string;
    partNumber: number;
    expiresInSeconds?: number;
  }): Promise<string>;
  completeMultipartUpload(params: {
    key: string;
    uploadId: string;
    parts: MultipartPart[];
  }): Promise<void>;
  abortMultipartUpload(params: { key: string; uploadId: string }): Promise<void>;
}

const DEFAULT_EXPIRY_SECONDS = 15 * 60;

const s3Driver: StorageService = {
  async getPresignedUploadUrl({ key, contentType, contentLength, expiresInSeconds }) {
    const command = new PutObjectCommand({
      Bucket: config.s3.bucket,
      Key: key,
      ContentType: contentType,
      ContentLength: contentLength,
    });
    return getSignedUrl(s3PresignClient, command, {
      expiresIn: expiresInSeconds ?? DEFAULT_EXPIRY_SECONDS,
    });
  },

  async getPresignedDownloadUrl({ key, fileName, expiresInSeconds }) {
    const safeName = fileName.replace(/["\r\n]/g, '_');
    const command = new GetObjectCommand({
      Bucket: config.s3.bucket,
      Key: key,
      ResponseContentDisposition: `attachment; filename="${safeName}"`,
    });
    return getSignedUrl(s3PresignClient, command, {
      expiresIn: expiresInSeconds ?? DEFAULT_EXPIRY_SECONDS,
    });
  },

  async getPresignedPreviewUrl({ key, mimeType, expiresInSeconds }) {
    const command = new GetObjectCommand({
      Bucket: config.s3.bucket,
      Key: key,
      ResponseContentType: mimeType,
      ResponseContentDisposition: 'inline',
    });
    return getSignedUrl(s3PresignClient, command, {
      expiresIn: expiresInSeconds ?? DEFAULT_EXPIRY_SECONDS,
    });
  },

  async headObject(key) {
    try {
      const response = await s3Client.send(
        new HeadObjectCommand({
          Bucket: config.s3.bucket,
          Key: key,
        }),
      );
      return {
        size: response.ContentLength ?? 0,
        contentType: response.ContentType ?? null,
        etag: response.ETag ?? null,
      };
    } catch (err) {
      const statusCode = (err as { $metadata?: { httpStatusCode?: number } })?.$metadata
        ?.httpStatusCode;
      if (statusCode === 404 || (err as { name?: string })?.name === 'NotFound') {
        return null;
      }
      throw err;
    }
  },

  async getObjectStream(key) {
    const response = await s3Client.send(
      new GetObjectCommand({
        Bucket: config.s3.bucket,
        Key: key,
      }),
    );
    if (!response.Body) {
      throw new Error(`Empty object body for ${key}`);
    }
    return response.Body as Readable;
  },

  async getObjectBuffer(key, maxBytes) {
    const response = await s3Client.send(
      new GetObjectCommand({
        Bucket: config.s3.bucket,
        Key: key,
        Range: maxBytes ? `bytes=0-${maxBytes - 1}` : undefined,
      }),
    );
    if (!response.Body) {
      return Buffer.alloc(0);
    }
    const bytes = await response.Body.transformToByteArray();
    return Buffer.from(bytes);
  },

  async putObjectBuffer({ key, body, contentType }) {
    await s3Client.send(
      new PutObjectCommand({
        Bucket: config.s3.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );
  },

  async copyObject(sourceKey, destKey) {
    await s3Client.send(
      new CopyObjectCommand({
        Bucket: config.s3.bucket,
        CopySource: `${config.s3.bucket}/${encodeURIComponent(sourceKey)}`,
        Key: destKey,
      }),
    );
  },

  async deleteObject(key) {
    await s3Client.send(
      new DeleteObjectCommand({
        Bucket: config.s3.bucket,
        Key: key,
      }),
    );
  },

  async listObjects(prefix) {
    const response = await s3Client.send(
      new ListObjectsV2Command({
        Bucket: config.s3.bucket,
        Prefix: prefix,
      }),
    );
    return (response.Contents ?? [])
      .filter((item): item is { Key: string; Size?: number; LastModified?: Date } =>
        Boolean(item.Key),
      )
      .map((item) => ({
        key: item.Key,
        size: item.Size ?? 0,
        lastModified: item.LastModified ?? null,
      }));
  },

  async createMultipartUpload({ key, contentType }) {
    const response = await s3Client.send(
      new CreateMultipartUploadCommand({
        Bucket: config.s3.bucket,
        Key: key,
        ContentType: contentType,
      }),
    );
    if (!response.UploadId) {
      throw new Error('Failed to initialize multipart upload');
    }
    return { uploadId: response.UploadId };
  },

  async getPresignedPartUrl({ key, uploadId, partNumber, expiresInSeconds }) {
    const command = new UploadPartCommand({
      Bucket: config.s3.bucket,
      Key: key,
      UploadId: uploadId,
      PartNumber: partNumber,
    });
    return getSignedUrl(s3PresignClient, command, {
      expiresIn: expiresInSeconds ?? DEFAULT_EXPIRY_SECONDS,
    });
  },

  async completeMultipartUpload({ key, uploadId, parts }) {
    const sorted = [...parts].sort((a, b) => a.partNumber - b.partNumber);
    await s3Client.send(
      new CompleteMultipartUploadCommand({
        Bucket: config.s3.bucket,
        Key: key,
        UploadId: uploadId,
        MultipartUpload: {
          Parts: sorted.map((p) => ({
            PartNumber: p.partNumber,
            ETag: p.etag,
          })),
        },
      }),
    );
  },

  async abortMultipartUpload({ key, uploadId }) {
    await s3Client.send(
      new AbortMultipartUploadCommand({
        Bucket: config.s3.bucket,
        Key: key,
        UploadId: uploadId,
      }),
    );
  },
};

export const s3StorageService: StorageService =
  config.storage.driver === 'local' ? localStorageService : s3Driver;
