import { and, eq, sql } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { fileVersions } from '../../db/schema/file-versions.js';
import { files } from '../../db/schema/files.js';

export interface StorageSummary {
  activeBytes: number;
  trashedBytes: number;
  fileCount: number;
}

export interface QuotaRepository {
  summarizeUserStorage(userId: string): Promise<StorageSummary>;
}

export const drizzleQuotaRepository: QuotaRepository = {
  async summarizeUserStorage(userId) {
    const [row] = await db
      .select({
        activeBytes: sql<number>`coalesce(sum(case when ${files.isDeleted} = false then ${files.sizeBytes} else 0 end), 0)::bigint`,
        trashedBytes: sql<number>`coalesce(sum(case when ${files.isDeleted} = true then ${files.sizeBytes} else 0 end), 0)::bigint`,
        fileCount: sql<number>`count(*)::int`,
      })
      .from(files)
      .where(and(eq(files.ownerId, userId), eq(files.status, 'ready')));

    const [versionRow] = await db
      .select({
        versionBytes: sql<number>`coalesce(sum(${fileVersions.sizeBytes}), 0)::bigint`,
      })
      .from(fileVersions)
      .where(eq(fileVersions.ownerId, userId));

    return {
      activeBytes: Number(row?.activeBytes ?? 0) + Number(versionRow?.versionBytes ?? 0),
      trashedBytes: Number(row?.trashedBytes ?? 0),
      fileCount: Number(row?.fileCount ?? 0),
    };
  },
};
