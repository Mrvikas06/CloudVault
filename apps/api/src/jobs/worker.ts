import { type Job, Worker } from 'bullmq';
import { createRedisConnection } from '../lib/redis.js';
import { moveToDeadLetterQueue } from './dlq.js';
import { runConsistencyCheckJob } from './processors/consistency-checker.js';
import { runEmailDigestJob } from './processors/email-digest.js';
import { runMalwareScanJob } from './processors/malware-scan.js';
import { runOrphanCleanupJob } from './processors/orphan-cleanup.js';
import { runThumbnailJob } from './processors/thumbnail.js';
import { runUploadValidationJob } from './processors/upload-validation.js';
import {
  closeAllQueues,
  FILE_JOBS_QUEUE,
  type FileJobPayload,
  MAINTENANCE_JOBS_QUEUE,
  type MaintenanceJobPayload,
} from './queues.js';

let fileWorker: Worker | null = null;
let maintenanceWorker: Worker | null = null;

export async function processFileJob(job: Job<FileJobPayload>): Promise<void> {
  switch (job.name) {
    case 'validate-upload':
      await runUploadValidationJob(job.data);
      return;
    case 'generate-thumbnail':
      await runThumbnailJob(job.data);
      return;
    case 'malware-scan':
      await runMalwareScanJob(job.data);
      return;
    default:
      throw new Error(`Unknown file job: ${job.name}`);
  }
}

export async function processMaintenanceJob(job: Job<MaintenanceJobPayload>): Promise<void> {
  switch (job.name) {
    case 'orphan-cleanup':
      await runOrphanCleanupJob();
      return;
    case 'consistency-check':
      await runConsistencyCheckJob();
      return;
    case 'email-digest':
      await runEmailDigestJob();
      return;
    default:
      throw new Error(`Unknown maintenance job: ${job.name}`);
  }
}

export function startWorkers(): { fileWorker: Worker; maintenanceWorker: Worker } {
  if (!fileWorker) {
    fileWorker = new Worker<FileJobPayload>(
      FILE_JOBS_QUEUE,
      async (job) => {
        await processFileJob(job);
      },
      {
        connection: createRedisConnection(),
        concurrency: 4,
      },
    );
    fileWorker.on('failed', (job, err) => {
      void moveToDeadLetterQueue(FILE_JOBS_QUEUE, job, err).catch(() => undefined);
    });
  }

  if (!maintenanceWorker) {
    maintenanceWorker = new Worker<MaintenanceJobPayload>(
      MAINTENANCE_JOBS_QUEUE,
      async (job) => {
        await processMaintenanceJob(job);
      },
      {
        connection: createRedisConnection(),
        concurrency: 1,
      },
    );
    maintenanceWorker.on('failed', (job, err) => {
      void moveToDeadLetterQueue(MAINTENANCE_JOBS_QUEUE, job, err).catch(() => undefined);
    });
  }

  return { fileWorker, maintenanceWorker };
}

export async function stopWorkers(): Promise<void> {
  await Promise.all([
    fileWorker?.close().catch(() => undefined),
    maintenanceWorker?.close().catch(() => undefined),
  ]);
  fileWorker = null;
  maintenanceWorker = null;
  await closeAllQueues();
}
