import { createApp } from './app.js';
import { config } from './config/index.js';
import { env } from './config/env.js';
import { startWorkers, stopWorkers } from './jobs/worker.js';
import { closeRedisClient } from './lib/redis.js';

const app = createApp();

if (config.worker.embedded && !config.isTest) {
  startWorkers();
  console.log('CloudVault embedded worker started');
}

const server = app.listen(env.PORT, () => {
  console.log(`CloudVault API listening on port ${env.PORT} (${env.NODE_ENV})`);
});

async function shutdown(signal: string): Promise<void> {
  console.log(`Received ${signal}, shutting down API...`);
  await stopWorkers();
  await closeRedisClient();
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
