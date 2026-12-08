import { type Job, type Queue } from 'bullmq';
import { type DeadLetterPayload, getDeadLetterQueue } from './queues.js';

export async function moveToDeadLetterQueue(
  originalQueue: string,
  job: Job | undefined,
  error: Error,
  dlq: Pick<Queue, 'add'> = getDeadLetterQueue(),
): Promise<boolean> {
  if (!job) {
    return false;
  }

  const maxAttempts = job.opts.attempts ?? 1;
  if (job.attemptsMade < maxAttempts) {
    return false;
  }

  const payload: DeadLetterPayload = {
    originalQueue,
    jobName: job.name,
    jobId: job.id,
    data: job.data,
    failedReason: error.message,
    attemptsMade: job.attemptsMade,
    failedAt: new Date().toISOString(),
  };

  await dlq.add(`dlq:${job.name}`, payload);
  return true;
}
