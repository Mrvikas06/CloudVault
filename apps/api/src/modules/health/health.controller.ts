import type { Request, Response } from 'express';
import { getHealthStatus } from './health.service.js';

export function healthController(_req: Request, res: Response): void {
  const payload = getHealthStatus();
  res.status(200).json(payload);
}
