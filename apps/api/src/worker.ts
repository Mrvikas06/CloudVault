import { env } from './config/env.js';
import { startWorkers, stopWorkers } from './jobs/worker.js';
import { closeRedisClient } from './lib/redis.js';

startWorkers();
console.log(`CloudVault worker started (${env.NODE_ENV})`);

async function shutdown(signal: string): Promise<void> {
  console.log(`Received ${signal}, shutting down worker...`);
  await stopWorkers();
  await closeRedisClient();
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
