import { Redis } from 'ioredis';
import { config } from '../config/index.js';

let sharedClient: Redis | null = null;

export function createRedisConnection(url = config.redis.url): Redis {
  return new Redis(url, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    lazyConnect: true,
  });
}

export function getRedisClient(): Redis {
  if (!sharedClient) {
    sharedClient = createRedisConnection();
  }
  return sharedClient;
}

export async function closeRedisClient(): Promise<void> {
  if (sharedClient) {
    const client = sharedClient;
    sharedClient = null;
    await client.quit().catch(() => client.disconnect());
  }
}
