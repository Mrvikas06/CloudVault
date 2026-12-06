import { type HealthResponse } from '@cloudvault/shared';

export function getHealthStatus(): HealthResponse {
  return {
    status: 'ok',
    service: 'cloudvault-api',
    version: '0.1.0',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
  };
}
