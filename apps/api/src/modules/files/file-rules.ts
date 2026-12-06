import { isFileTypeAllowed } from '@cloudvault/shared';
import { AppError } from '../../middleware/error-handler.js';

export function validateFileType(fileName: string, mimeType: string): string {
  const normalizedMime = mimeType.split(';')[0]?.trim().toLowerCase() ?? '';
  if (!isFileTypeAllowed(fileName, normalizedMime)) {
    throw new AppError(400, 'UNSUPPORTED_FILE_TYPE', 'This file type is not permitted for upload');
  }
  return normalizedMime;
}
