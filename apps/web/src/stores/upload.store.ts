import {
  isFileTypeAllowed,
  MAX_FILE_SIZE_BYTES,
  MULTIPART_THRESHOLD_BYTES,
} from '@cloudvault/shared';
import { create } from 'zustand';
import {
  abortMultipartRequest,
  completeMultipartRequest,
  confirmUploadRequest,
  getMultipartPartUrlRequest,
  initMultipartRequest,
  presignUploadRequest,
  uploadBlobToPresignedUrl,
} from '@/features/files/files.api';
import { type UploadStatus } from '@/features/files/UploadProgressBar';
import { ApiRequestError } from '@/lib/api-client';

export interface UploadQueueItem {
  id: string;
  file: File;
  fileName: string;
  sizeBytes: number;
  folderId: string | null;
  uploadedBytes: number;
  progress: number;
  status: UploadStatus;
  errorMessage: string | null;
  fileId: string | null;
  uploadId: string | null;
  abortController: AbortController | null;
}

interface UploadState {
  items: UploadQueueItem[];
  onFileCompleted: (() => void) | null;
  setOnFileCompleted: (cb: (() => void) | null) => void;
  enqueueFiles: (files: File[], folderId?: string | null) => void;
  cancelUpload: (id: string) => void;
  retryUpload: (id: string) => void;
  dismissUpload: (id: string) => void;
  clearCompleted: () => void;
}

const MAX_CONCURRENT_UPLOADS = 3;

function createQueueId(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

async function runSingleUpload(itemId: string) {
  const store = useUploadStore.getState();
  const item = store.items.find((i) => i.id === itemId);
  if (!item || item.status !== 'queued') return;

  const mimeType = item.file.type || 'application/octet-stream';
  if (!isFileTypeAllowed(item.fileName, mimeType)) {
    useUploadStore.setState((s) => ({
      items: s.items.map((i) =>
        i.id === itemId
          ? {
              ...i,
              status: 'error',
              errorMessage: 'This file type is not permitted for upload',
            }
          : i,
      ),
    }));
    processQueue();
    return;
  }

  if (item.sizeBytes <= 0 || item.sizeBytes > MAX_FILE_SIZE_BYTES) {
    useUploadStore.setState((s) => ({
      items: s.items.map((i) =>
        i.id === itemId
          ? {
              ...i,
              status: 'error',
              errorMessage:
                item.sizeBytes <= 0
                  ? 'Empty files cannot be uploaded'
                  : 'File exceeds maximum 500 MB limit',
            }
          : i,
      ),
    }));
    processQueue();
    return;
  }

  const abortController = new AbortController();
  useUploadStore.setState((s) => ({
    items: s.items.map((i) =>
      i.id === itemId
        ? {
            ...i,
            status: 'uploading',
            errorMessage: null,
            uploadedBytes: 0,
            progress: 0,
            abortController,
          }
        : i,
    ),
  }));

  try {
    if (item.sizeBytes > MULTIPART_THRESHOLD_BYTES) {
      const { file, uploadId, chunkSizeBytes } = await initMultipartRequest({
        fileName: item.fileName,
        mimeType,
        sizeBytes: item.sizeBytes,
        folderId: item.folderId,
      });

      useUploadStore.setState((s) => ({
        items: s.items.map((i) => (i.id === itemId ? { ...i, fileId: file.id, uploadId } : i)),
      }));

      const totalParts = Math.ceil(item.sizeBytes / chunkSizeBytes);
      const completedParts: Array<{ partNumber: number; etag: string }> = [];

      for (let partNumber = 1; partNumber <= totalParts; partNumber++) {
        if (abortController.signal.aborted) {
          throw new DOMException('Upload cancelled', 'AbortError');
        }

        const start = (partNumber - 1) * chunkSizeBytes;
        const end = Math.min(start + chunkSizeBytes, item.sizeBytes);
        const chunk = item.file.slice(start, end);

        const { url } = await getMultipartPartUrlRequest({
          fileId: file.id,
          uploadId,
          partNumber,
        });

        const { etag } = await uploadBlobToPresignedUrl(url, chunk, null, {
          signal: abortController.signal,
          onProgress: (loaded) => {
            const totalLoaded = start + loaded;
            const progress = Math.min(99, (totalLoaded / item.sizeBytes) * 100);
            useUploadStore.setState((s) => ({
              items: s.items.map((i) =>
                i.id === itemId ? { ...i, uploadedBytes: totalLoaded, progress } : i,
              ),
            }));
          },
        });

        completedParts.push({
          partNumber,
          etag: etag ?? `"part-${partNumber}"`,
        });
      }

      useUploadStore.setState((s) => ({
        items: s.items.map((i) =>
          i.id === itemId ? { ...i, status: 'confirming', progress: 99 } : i,
        ),
      }));

      await completeMultipartRequest({
        fileId: file.id,
        uploadId,
        parts: completedParts,
      });
    } else {
      const { file, uploadUrl } = await presignUploadRequest({
        fileName: item.fileName,
        mimeType,
        sizeBytes: item.sizeBytes,
        folderId: item.folderId,
      });

      useUploadStore.setState((s) => ({
        items: s.items.map((i) => (i.id === itemId ? { ...i, fileId: file.id } : i)),
      }));

      await uploadBlobToPresignedUrl(uploadUrl, item.file, mimeType, {
        signal: abortController.signal,
        onProgress: (loaded) => {
          const progress = Math.min(99, (loaded / item.sizeBytes) * 100);
          useUploadStore.setState((s) => ({
            items: s.items.map((i) =>
              i.id === itemId ? { ...i, uploadedBytes: loaded, progress } : i,
            ),
          }));
        },
      });

      useUploadStore.setState((s) => ({
        items: s.items.map((i) =>
          i.id === itemId ? { ...i, status: 'confirming', progress: 99 } : i,
        ),
      }));

      await confirmUploadRequest(file.id);
    }

    useUploadStore.setState((s) => ({
      items: s.items.map((i) =>
        i.id === itemId
          ? {
              ...i,
              status: 'completed',
              progress: 100,
              uploadedBytes: item.sizeBytes,
              abortController: null,
            }
          : i,
      ),
    }));
    useUploadStore.getState().onFileCompleted?.();
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      const latest = useUploadStore.getState().items.find((i) => i.id === itemId);
      if (latest?.fileId && latest?.uploadId) {
        void abortMultipartRequest({ fileId: latest.fileId, uploadId: latest.uploadId }).catch(
          () => undefined,
        );
      }
      useUploadStore.setState((s) => ({
        items: s.items.map((i) =>
          i.id === itemId ? { ...i, status: 'cancelled', abortController: null } : i,
        ),
      }));
    } else {
      const message =
        err instanceof ApiRequestError || err instanceof Error ? err.message : 'Upload failed';
      useUploadStore.setState((s) => ({
        items: s.items.map((i) =>
          i.id === itemId
            ? { ...i, status: 'error', errorMessage: message, abortController: null }
            : i,
        ),
      }));
    }
  } finally {
    processQueue();
  }
}

function processQueue() {
  const { items } = useUploadStore.getState();
  const activeCount = items.filter(
    (i) => i.status === 'uploading' || i.status === 'confirming',
  ).length;
  const availableSlots = Math.max(0, MAX_CONCURRENT_UPLOADS - activeCount);
  if (availableSlots === 0) return;

  const queued = items.filter((i) => i.status === 'queued').slice(0, availableSlots);
  for (const item of queued) {
    void runSingleUpload(item.id);
  }
}

export const useUploadStore = create<UploadState>((set, get) => ({
  items: [],
  onFileCompleted: null,
  setOnFileCompleted: (cb) => set({ onFileCompleted: cb }),
  enqueueFiles: (files, folderId = null) => {
    const nextItems: UploadQueueItem[] = files.map((file) => ({
      id: createQueueId(),
      file,
      fileName: file.name,
      sizeBytes: file.size,
      folderId,
      uploadedBytes: 0,
      progress: 0,
      status: 'queued',
      errorMessage: null,
      fileId: null,
      uploadId: null,
      abortController: null,
    }));
    set((s) => ({ items: [...nextItems, ...s.items] }));
    processQueue();
  },
  cancelUpload: (id) => {
    const target = get().items.find((i) => i.id === id);
    if (!target) return;
    if (target.abortController) {
      target.abortController.abort();
    } else if (target.status === 'queued') {
      set((s) => ({
        items: s.items.map((i) => (i.id === id ? { ...i, status: 'cancelled' } : i)),
      }));
    }
  },
  retryUpload: (id) => {
    set((s) => ({
      items: s.items.map((i) =>
        i.id === id && (i.status === 'error' || i.status === 'cancelled')
          ? { ...i, status: 'queued', progress: 0, uploadedBytes: 0, errorMessage: null }
          : i,
      ),
    }));
    processQueue();
  },
  dismissUpload: (id) => {
    set((s) => ({
      items: s.items.filter((i) => i.id !== id),
    }));
  },
  clearCompleted: () => {
    set((s) => ({
      items: s.items.filter((i) => i.status !== 'completed' && i.status !== 'cancelled'),
    }));
  },
}));
