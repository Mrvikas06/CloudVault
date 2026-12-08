import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  DEAD_LETTER_QUEUE,
  FILE_JOBS_QUEUE,
  getDeadLetterQueue,
  getFileJobsQueue,
  getMaintenanceJobsQueue,
  MAINTENANCE_JOBS_QUEUE,
} from './queues.js';

export interface QueueStatsItem {
  name: string;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
}

export interface QueueDashboardResponse {
  queues: QueueStatsItem[];
  deadLetterCount: number;
  unavailable?: boolean;
}

export type QueueStatsProvider = () => Promise<QueueDashboardResponse>;

async function defaultQueueStatsProvider(): Promise<QueueDashboardResponse> {
  try {
    const fileQ = getFileJobsQueue();
    const maintQ = getMaintenanceJobsQueue();
    const dlq = getDeadLetterQueue();

    const [fileCounts, maintCounts, dlqCounts] = await Promise.all([
      fileQ.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed'),
      maintQ.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed'),
      dlq.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed'),
    ]);

    return {
      queues: [
        {
          name: FILE_JOBS_QUEUE,
          waiting: fileCounts.waiting ?? 0,
          active: fileCounts.active ?? 0,
          completed: fileCounts.completed ?? 0,
          failed: fileCounts.failed ?? 0,
          delayed: fileCounts.delayed ?? 0,
        },
        {
          name: MAINTENANCE_JOBS_QUEUE,
          waiting: maintCounts.waiting ?? 0,
          active: maintCounts.active ?? 0,
          completed: maintCounts.completed ?? 0,
          failed: maintCounts.failed ?? 0,
          delayed: maintCounts.delayed ?? 0,
        },
        {
          name: DEAD_LETTER_QUEUE,
          waiting: dlqCounts.waiting ?? 0,
          active: dlqCounts.active ?? 0,
          completed: dlqCounts.completed ?? 0,
          failed: dlqCounts.failed ?? 0,
          delayed: dlqCounts.delayed ?? 0,
        },
      ],
      deadLetterCount: (dlqCounts.waiting ?? 0) + (dlqCounts.failed ?? 0),
    };
  } catch {
    return {
      queues: [],
      deadLetterCount: 0,
      unavailable: true,
    };
  }
}

export function createQueueDashboardRouter(
  getStats: QueueStatsProvider = defaultQueueStatsProvider,
): Router {
  const router = Router();

  router.get('/', requireAuth, async (_req, res, next) => {
    try {
      const stats = await getStats();
      res.status(200).json(stats);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export const queueDashboardRouter: Router = createQueueDashboardRouter();
