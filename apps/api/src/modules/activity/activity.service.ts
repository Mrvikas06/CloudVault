import { type ActivityFeedResponse } from '@cloudvault/shared';
import {
  type ActivityRepository,
  type CreateActivityInput,
  toActivityItem,
} from './activity.repository.js';

export interface ActivityServiceDeps {
  activityRepo: ActivityRepository;
}

export function createActivityService({ activityRepo }: ActivityServiceDeps) {
  return {
    async record(input: CreateActivityInput): Promise<void> {
      await activityRepo.create(input);
    },

    async listFeed(userId: string, limit = 50): Promise<ActivityFeedResponse> {
      const clamped = Math.max(1, Math.min(100, limit));
      const records = await activityRepo.listByUser(userId, clamped);
      return {
        activities: records.map(toActivityItem),
      };
    },
  };
}

export type ActivityService = ReturnType<typeof createActivityService>;
