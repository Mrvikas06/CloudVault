import { isFileTypeAllowed, MAX_FILE_SIZE_BYTES } from '@cloudvault/shared';
import { AppError } from '../../middleware/error-handler.js';

export function validateFileType(fileName: string, mimeType: string): string {
  const normalizedMime = mimeType.split(';')[0]?.trim().toLowerCase() ?? '';
  if (!isFileTypeAllowed(fileName, normalizedMime)) {
    throw new AppError(400, 'UNSUPPORTED_FILE_TYPE', 'This file type is not permitted for upload');
  }
  return normalizedMime;
}

export function validateUploadSize(sizeBytes: number, quotaBytes: number, usedBytes: number): void {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    throw new AppError(400, 'INVALID_FILE_SIZE', 'File size must be greater than 0 bytes');
  }

  if (sizeBytes > MAX_FILE_SIZE_BYTES) {
    throw new AppError(
      413,
      'FILE_TOO_LARGE',
      `File exceeds the maximum allowed size of ${Math.round(MAX_FILE_SIZE_BYTES / (1024 * 1024))} MB`,
    );
  }

  if (usedBytes + sizeBytes > quotaBytes) {
    throw new AppError(413, 'QUOTA_EXCEEDED', 'Insufficient storage quota for this upload');
  }
}
