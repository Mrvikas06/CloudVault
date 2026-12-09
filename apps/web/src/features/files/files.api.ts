import {
  type FileItem,
  type MultipartAbortInput,
  type MultipartCompleteInput,
  type MultipartInitInput,
  type MultipartPartUrlInput,
  type PresignUploadInput,
} from '@cloudvault/shared';
import { apiFetch } from '@/lib/api-client';

export function listFilesRequest(): Promise<{ files: FileItem[] }> {
  return apiFetch<{ files: FileItem[] }>('/files');
}

export function presignUploadRequest(
  input: PresignUploadInput,
): Promise<{ file: FileItem; uploadUrl: string }> {
  return apiFetch<{ file: FileItem; uploadUrl: string }>('/files/presign', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function confirmUploadRequest(fileId: string): Promise<{ file: FileItem }> {
  return apiFetch<{ file: FileItem }>('/files/confirm', {
    method: 'POST',
    body: JSON.stringify({ fileId }),
  });
}

export function initMultipartRequest(
  input: MultipartInitInput,
): Promise<{ file: FileItem; uploadId: string; chunkSizeBytes: number }> {
  return apiFetch<{ file: FileItem; uploadId: string; chunkSizeBytes: number }>(
    '/files/multipart/init',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  );
}

export function getMultipartPartUrlRequest(input: MultipartPartUrlInput): Promise<{ url: string }> {
  return apiFetch<{ url: string }>('/files/multipart/part-url', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function completeMultipartRequest(
  input: MultipartCompleteInput,
): Promise<{ file: FileItem }> {
  return apiFetch<{ file: FileItem }>('/files/multipart/complete', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function abortMultipartRequest(input: MultipartAbortInput): Promise<void> {
  return apiFetch<void>('/files/multipart/abort', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function presignDownloadRequest(
  fileId: string,
): Promise<{ url: string; fileName: string; mimeType: string; sizeBytes: number }> {
  return apiFetch<{ url: string; fileName: string; mimeType: string; sizeBytes: number }>(
    `/files/${fileId}/download`,
  );
}

export function presignPreviewRequest(
  fileId: string,
): Promise<{ url: string; fileName: string; mimeType: string; sizeBytes: number }> {
  return apiFetch<{ url: string; fileName: string; mimeType: string; sizeBytes: number }>(
    `/files/${fileId}/preview`,
  );
}

export function getFileThumbnailRequest(fileId: string): Promise<{ url: string | null }> {
  return apiFetch<{ url: string | null }>(`/files/${fileId}/thumbnail`);
}

export function listStarredFilesRequest(): Promise<{ files: FileItem[] }> {
  return apiFetch<{ files: FileItem[] }>('/files/starred');
}

export function listRecentFilesRequest(limit = 30): Promise<{ files: FileItem[] }> {
  return apiFetch<{ files: FileItem[] }>(`/files/recent?limit=${limit}`);
}

export function toggleStarFileRequest(
  fileId: string,
  isStarred: boolean,
): Promise<{ file: FileItem }> {
  return apiFetch<{ file: FileItem }>(`/files/${fileId}/star`, {
    method: 'PATCH',
    body: JSON.stringify({ isStarred }),
  });
}

export function checkDuplicatesRequest(contentHash: string): Promise<{ duplicates: FileItem[] }> {
  return apiFetch<{ duplicates: FileItem[] }>('/files/duplicates/check', {
    method: 'POST',
    body: JSON.stringify({ contentHash }),
  });
}

export interface UploadProgressCallbacks {
  onProgress: (loadedBytes: number) => void;
  signal: AbortSignal;
}

export function uploadBlobToPresignedUrl(
  url: string,
  body: Blob,
  contentType: string | null,
  { onProgress, signal }: UploadProgressCallbacks,
): Promise<{ etag: string | null }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url, true);
    if (contentType) {
      xhr.setRequestHeader('Content-Type', contentType);
    }

    const onAbort = () => {
      xhr.abort();
      reject(new DOMException('Upload cancelled', 'AbortError'));
    };

    if (signal.aborted) {
      onAbort();
      return;
    }

    signal.addEventListener('abort', onAbort, { once: true });

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(event.loaded);
      }
    };

    xhr.onload = () => {
      signal.removeEventListener('abort', onAbort);
      if (xhr.status >= 200 && xhr.status < 300) {
        const etag = xhr.getResponseHeader('ETag');
        resolve({ etag });
      } else {
        reject(new Error(`Storage upload failed with status ${xhr.status}`));
      }
    };

    xhr.onerror = () => {
      signal.removeEventListener('abort', onAbort);
      reject(new Error('Network error while uploading to storage'));
    };

    xhr.send(body);
  });
}
