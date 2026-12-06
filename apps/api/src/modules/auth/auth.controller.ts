import type { RegisterInput } from '@cloudvault/shared';
import type { NextFunction, Request, Response } from 'express';
import type { AuthService } from './auth.service.js';

export function createAuthController(authService: AuthService) {
  return {
    async register(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await authService.register(req.body as RegisterInput);
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },
  };
}
