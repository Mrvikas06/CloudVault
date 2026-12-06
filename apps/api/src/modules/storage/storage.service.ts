import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { config } from '../../config/index.js';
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

export interface StorageService {
  getPresignedUploadUrl(params: PresignUploadParams): Promise<string>;
  getPresignedDownloadUrl(params: PresignDownloadParams): Promise<string>;
  headObject(key: string): Promise<ObjectMetadata | null>;
  deleteObject(key: string): Promise<void>;
  listObjects(prefix: string): Promise<ListedObject[]>;
}

const DEFAULT_EXPIRY_SECONDS = 15 * 60;

export const s3StorageService: StorageService = {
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
};
