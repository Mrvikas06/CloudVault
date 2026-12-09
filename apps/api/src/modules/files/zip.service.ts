import { Readable, type Writable } from 'node:stream';
import * as archiverModule from 'archiver';
import { AppError } from '../../middleware/error-handler.js';

interface ZipArchiveStream {
  pipe(dest: Writable): Writable;
  append(source: Readable | Buffer, data: { name: string }): unknown;
  finalize(): Promise<void>;
  on(event: 'error', listener: (err: Error) => void): unknown;
}

const ZipArchiveCtor = (
  archiverModule as unknown as {
    ZipArchive: new (options?: { zlib?: { level?: number } }) => ZipArchiveStream;
  }
).ZipArchive;
import { type FileRepository } from '../files/file.repository.js';
import { type FolderRepository } from '../folders/folder.repository.js';
import { type StorageService } from '../storage/storage.service.js';

export interface ZipEntryItem {
  storageKey: string;
  archivePath: string;
}

export interface ZipServiceDeps {
  fileRepo: FileRepository;
  folderRepo: FolderRepository;
  storage: StorageService;
}

export function createZipService({ fileRepo, folderRepo, storage }: ZipServiceDeps) {
  async function collectFolderEntries(
    userId: string,
    folderId: string,
    prefix: string,
    entries: ZipEntryItem[],
  ): Promise<void> {
    const directFiles = await fileRepo.listReadyByOwnerInFolder(userId, folderId);
    for (const file of directFiles) {
      if (file.isQuarantined || file.scanStatus === 'infected') {
        continue;
      }
      entries.push({
        storageKey: file.storageKey,
        archivePath: `${prefix}/${file.name}`,
      });
    }

    const childFolders = await folderRepo.listByParent(userId, folderId);
    for (const child of childFolders) {
      await collectFolderEntries(userId, child.id, `${prefix}/${child.name}`, entries);
    }
  }

  return {
    async collectEntriesForItems(
      userId: string,
      input: { fileIds?: string[]; folderIds?: string[] },
    ): Promise<ZipEntryItem[]> {
      const entries: ZipEntryItem[] = [];
      const fileIds = input.fileIds ?? [];
      const folderIds = input.folderIds ?? [];

      for (const fileId of fileIds) {
        const file = await fileRepo.findByIdForOwner(fileId, userId);
        if (!file || file.status !== 'ready') {
          throw new AppError(404, 'FILE_NOT_FOUND', 'One or more files were not found');
        }
        if (file.isQuarantined || file.scanStatus === 'infected') {
          throw new AppError(403, 'FILE_QUARANTINED', 'Cannot zip quarantined file');
        }
        entries.push({
          storageKey: file.storageKey,
          archivePath: file.name,
        });
      }

      for (const folderId of folderIds) {
        const folder = await folderRepo.findByIdForOwner(folderId, userId);
        if (!folder) {
          throw new AppError(404, 'FOLDER_NOT_FOUND', 'One or more folders were not found');
        }
        await collectFolderEntries(userId, folder.id, folder.name, entries);
      }

      return entries;
    },

    async streamZipToWritable(entries: ZipEntryItem[], writable: Writable): Promise<void> {
      const archive = new ZipArchiveCtor({ zlib: { level: 6 } });

      const completion = new Promise<void>((resolve, reject) => {
        archive.on('error', reject);
        writable.on('error', reject);
        writable.on('finish', resolve);
      });

      archive.pipe(writable);

      for (const entry of entries) {
        let stream: Readable;
        if (storage.getObjectStream) {
          stream = await storage.getObjectStream(entry.storageKey);
        } else if (storage.getObjectBuffer) {
          const buf = await storage.getObjectBuffer(entry.storageKey);
          stream = Readable.from(buf);
        } else {
          stream = Readable.from(Buffer.alloc(0));
        }
        archive.append(stream, { name: entry.archivePath });
      }

      await archive.finalize();
      await completion;
    },
  };
}

export type ZipService = ReturnType<typeof createZipService>;
