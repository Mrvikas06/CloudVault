export const MAX_FILE_SIZE_BYTES = 500 * 1024 * 1024; // 500 MB
export const MULTIPART_THRESHOLD_BYTES = 10 * 1024 * 1024; // 10 MB
export const MULTIPART_CHUNK_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB (S3 minimum part size)

export const BLOCKED_FILE_EXTENSIONS = new Set([
  '.exe',
  '.bat',
  '.cmd',
  '.com',
  '.msi',
  '.scr',
  '.pif',
  '.vbs',
  '.vbe',
  '.jse',
  '.wsf',
  '.wsh',
  '.ps1',
  '.sh',
  '.dll',
  '.sys',
]);

export const ALLOWED_MIME_PREFIXES = ['image/', 'video/', 'audio/', 'text/'] as const;

export const ALLOWED_EXACT_MIMES = new Set([
  'application/pdf',
  'application/json',
  'application/xml',
  'application/zip',
  'application/x-zip-compressed',
  'application/gzip',
  'application/x-tar',
  'application/msword',
  'application/vnd.ms-excel',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.oasis.opendocument.text',
  'application/vnd.oasis.opendocument.spreadsheet',
]);

export function getFileExtension(fileName: string): string {
  const lastDot = fileName.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === fileName.length - 1) {
    return '';
  }
  return fileName.slice(lastDot).toLowerCase();
}

export function isFileTypeAllowed(fileName: string, mimeType: string): boolean {
  const ext = getFileExtension(fileName);
  if (ext && BLOCKED_FILE_EXTENSIONS.has(ext)) {
    return false;
  }

  const normalizedMime = mimeType.split(';')[0]?.trim().toLowerCase() ?? '';
  if (!normalizedMime) {
    return false;
  }

  if (ALLOWED_EXACT_MIMES.has(normalizedMime)) {
    return true;
  }

  return ALLOWED_MIME_PREFIXES.some((prefix) => normalizedMime.startsWith(prefix));
}
