import type { LoginInput, RegisterInput } from '@cloudvault/shared';
import type { NextFunction, Request, Response } from 'express';
import { config } from '../../config/index.js';
import { AppError } from '../../middleware/error-handler.js';
import type { AuthService } from './auth.service.js';

function setRefreshCookie(res: Response, token: string): void {
  res.cookie(config.auth.refreshCookieName, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.auth.cookieSecure,
    path: '/api/auth',
    maxAge: config.auth.refreshTokenTtlDays * 24 * 60 * 60 * 1000,
  });
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(config.auth.refreshCookieName, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.auth.cookieSecure,
    path: '/api/auth',
  });
}

export function createAuthController(authService: AuthService) {
  return {
    async register(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { user, accessToken, refreshToken } = await authService.register(
          req.body as RegisterInput,
        );
        setRefreshCookie(res, refreshToken);
        res.status(201).json({ user, accessToken });
      } catch (err) {
        next(err);
      }
    },

    async login(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { user, accessToken, refreshToken } = await authService.login(req.body as LoginInput);
        setRefreshCookie(res, refreshToken);
        res.status(200).json({ user, accessToken });
      } catch (err) {
        next(err);
      }
    },

    async refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const rawToken = req.cookies?.[config.auth.refreshCookieName] as string | undefined;
        const { user, accessToken, refreshToken } = await authService.refresh(rawToken);
        setRefreshCookie(res, refreshToken);
        res.status(200).json({ user, accessToken });
      } catch (err) {
        clearRefreshCookie(res);
        next(err);
      }
    },

    async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const rawToken = req.cookies?.[config.auth.refreshCookieName] as string | undefined;
        await authService.logout(rawToken);
        clearRefreshCookie(res);
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    },

    async me(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        if (!req.user) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
        }
        const user = await authService.getCurrentUser(req.user.id);
        res.status(200).json({ user });
      } catch (err) {
        next(err);
      }
    },
  };
}
