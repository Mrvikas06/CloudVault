import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { hashPassword } from '../lib/password.js';
import { db } from './index.js';
import { activityLogs } from './schema/activity.js';
import { files } from './schema/files.js';
import { folders } from './schema/folders.js';
import { users } from './schema/users.js';

async function seed() {
  const demoEmail = 'demo@cloudvault.app';
  const existing = await db.select().from(users).where(eq(users.email, demoEmail)).limit(1);

  let userId = existing[0]?.id;
  if (!userId) {
    const passwordHash = await hashPassword('DemoPass123!');
    const [created] = await db
      .insert(users)
      .values({
        email: demoEmail,
        name: 'Demo User',
        passwordHash,
        storageQuotaBytes: 5 * 1024 * 1024 * 1024,
        storageUsedBytes: 0,
      })
      .returning();
    userId = created?.id;
  }

  if (!userId) {
    throw new Error('Failed to create or locate demo user');
  }

  const existingFolders = await db.select().from(folders).where(eq(folders.ownerId, userId));
  if (existingFolders.length === 0) {
    const [projectsFolder] = await db
      .insert(folders)
      .values({ ownerId: userId, parentId: null, name: 'Projects' })
      .returning();

    if (projectsFolder) {
      await db.insert(folders).values({
        ownerId: userId,
        parentId: projectsFolder.id,
        name: 'CloudVault Launch',
      });

      const [sampleFile] = await db
        .insert(files)
        .values({
          ownerId: userId,
          folderId: projectsFolder.id,
          name: 'architecture-overview.md',
          storageKey: `demo/${userId}/architecture-overview.md`,
          mimeType: 'text/markdown',
          sizeBytes: 4096,
          status: 'ready',
          scanStatus: 'clean',
        })
        .returning();

      if (sampleFile) {
        await db.insert(activityLogs).values({
          userId,
          action: 'upload',
          resourceType: 'file',
          resourceId: sampleFile.id,
          resourceName: sampleFile.name,
          metadata: { seeded: true },
        });
      }
    }
  }

  console.log(`Seeded demo account: ${demoEmail}`);
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
