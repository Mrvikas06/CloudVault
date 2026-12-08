import { Queue } from 'bullmq';
import { config } from '../config/index.js';
import { getRedisClient } from '../lib/redis.js';

export const FILE_JOBS_QUEUE = 'file-jobs';
export const MAINTENANCE_JOBS_QUEUE = 'maintenance-jobs';
export const DEAD_LETTER_QUEUE = 'file-jobs-dlq';

export interface FileJobPayload {
  fileId: string;
  ownerId: string;
  storageKey: string;
  mimeType: string;
  fileName: string;
}

export interface MaintenanceJobPayload {
  triggeredAt: string;
}

export interface DeadLetterPayload {
  originalQueue: string;
  jobName: string;
  jobId: string | undefined;
  data: unknown;
  failedReason: string;
  attemptsMade: number;
  failedAt: string;
}

export const DEFAULT_JOB_OPTIONS = {
  attempts: 3,
  backoff: {
    type: 'exponential' as const,
    delay: 2000,
  },
  removeOnComplete: { count: 100 },
  removeOnFail: { count: 200 },
};

export type FileJobName = 'validate-upload' | 'malware-scan' | 'generate-thumbnail';

export function getJobOptions(jobName: FileJobName) {
  switch (jobName) {
    case 'malware-scan':
      return {
        ...DEFAULT_JOB_OPTIONS,
        attempts: 4,
        backoff: { type: 'exponential' as const, delay: 3000 },
      };
    case 'generate-thumbnail':
      return {
        ...DEFAULT_JOB_OPTIONS,
        attempts: 3,
        backoff: { type: 'exponential' as const, delay: 1500 },
      };
    case 'validate-upload':
      return {
        ...DEFAULT_JOB_OPTIONS,
        attempts: 3,
        backoff: { type: 'exponential' as const, delay: 1000 },
      };
  }
}

let fileJobsQueue: Queue | null = null;
let maintenanceJobsQueue: Queue | null = null;
let deadLetterQueue: Queue | null = null;

export function getFileJobsQueue(): Queue {
  if (!fileJobsQueue) {
    fileJobsQueue = new Queue(FILE_JOBS_QUEUE, {
      connection: getRedisClient(),
      defaultJobOptions: DEFAULT_JOB_OPTIONS,
    });
  }
  return fileJobsQueue;
}

export function getMaintenanceJobsQueue(): Queue {
  if (!maintenanceJobsQueue) {
    maintenanceJobsQueue = new Queue(MAINTENANCE_JOBS_QUEUE, {
      connection: getRedisClient(),
      defaultJobOptions: DEFAULT_JOB_OPTIONS,
    });
  }
  return maintenanceJobsQueue;
}

export function getDeadLetterQueue(): Queue {
  if (!deadLetterQueue) {
    deadLetterQueue = new Queue(DEAD_LETTER_QUEUE, {
      connection: getRedisClient(),
      defaultJobOptions: {
        removeOnComplete: { count: 500 },
        removeOnFail: { count: 500 },
      },
    });
  }
  return deadLetterQueue;
}

export async function enqueueFileProcessingJobs(payload: FileJobPayload): Promise<void> {
  if (config.isTest) {
    return;
  }

  const queue = getFileJobsQueue();
  await queue.add('validate-upload', payload, getJobOptions('validate-upload'));
  await queue.add('malware-scan', payload, getJobOptions('malware-scan'));

  if (payload.mimeType.startsWith('image/')) {
    await queue.add('generate-thumbnail', payload, getJobOptions('generate-thumbnail'));
  }
}

export async function closeAllQueues(): Promise<void> {
  await Promise.all([
    fileJobsQueue?.close().catch(() => undefined),
    maintenanceJobsQueue?.close().catch(() => undefined),
    deadLetterQueue?.close().catch(() => undefined),
  ]);
  fileJobsQueue = null;
  maintenanceJobsQueue = null;
  deadLetterQueue = null;
}
