import { z } from 'zod';

export const fileStatusSchema = z.enum(['pending', 'ready', 'failed']);
export const fileScanStatusSchema = z.enum(['pending', 'clean', 'infected', 'error']);

export const fileItemSchema = z.object({
  id: z.string().uuid(),
  ownerId: z.string().uuid(),
  folderId: z.string().uuid().nullable(),
  name: z.string(),
  mimeType: z.string(),
  sizeBytes: z.number().nonnegative(),
  contentHash: z.string().nullable().optional(),
  thumbnailKey: z.string().nullable().optional(),
  status: fileStatusSchema,
  scanStatus: fileScanStatusSchema.optional(),
  isQuarantined: z.boolean().optional(),
  isStarred: z.boolean().optional(),
  colorLabel: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const presignUploadSchema = z.object({
  fileName: z.string().trim().min(1, 'File name is required').max(255),
  mimeType: z.string().trim().min(1, 'MIME type is required').max(150),
  sizeBytes: z.number().int().positive('File size must be greater than 0'),
  folderId: z.string().uuid().nullable().optional(),
  contentHash: z
    .string()
    .regex(/^[a-f0-9]{64}$/i)
    .optional(),
});

export const confirmUploadSchema = z.object({
  fileId: z.string().uuid(),
});

export const multipartInitSchema = presignUploadSchema;

export const multipartPartUrlSchema = z.object({
  fileId: z.string().uuid(),
  uploadId: z.string().min(1),
  partNumber: z.number().int().min(1).max(10_000),
});

export const multipartCompleteSchema = z.object({
  fileId: z.string().uuid(),
  uploadId: z.string().min(1),
  parts: z
    .array(
      z.object({
        partNumber: z.number().int().min(1).max(10_000),
        etag: z.string().min(1),
      }),
    )
    .min(1),
});

export const multipartAbortSchema = z.object({
  fileId: z.string().uuid(),
  uploadId: z.string().min(1),
});

export type FileStatus = z.infer<typeof fileStatusSchema>;
export type FileScanStatus = z.infer<typeof fileScanStatusSchema>;
export type FileItem = z.infer<typeof fileItemSchema>;
export type PresignUploadInput = z.infer<typeof presignUploadSchema>;
export type ConfirmUploadInput = z.infer<typeof confirmUploadSchema>;
export type MultipartInitInput = z.infer<typeof multipartInitSchema>;
export type MultipartPartUrlInput = z.infer<typeof multipartPartUrlSchema>;
export type MultipartCompleteInput = z.infer<typeof multipartCompleteSchema>;
export type MultipartAbortInput = z.infer<typeof multipartAbortSchema>;
