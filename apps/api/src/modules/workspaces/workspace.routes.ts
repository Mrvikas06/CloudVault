import {
  collaboratorRoleSchema,
  createWorkspaceSchema,
  inviteMemberSchema,
} from '@cloudvault/shared';
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { createAuthRateLimiter } from '../../middleware/rate-limit.js';
import { validateRequest } from '../../middleware/validate.js';
import { defaultEmailService } from '../email/email.service.js';
import { drizzleUserRepository } from '../users/user.repository.js';
import { drizzleWorkspaceRepository } from './workspace.repository.js';
import { createWorkspaceService } from './workspace.service.js';

const workspaceIdParams = z.object({ id: z.string().uuid() });
const memberParams = z.object({ id: z.string().uuid(), userId: z.string().uuid() });
const updateRoleSchema = z.object({ role: collaboratorRoleSchema });
const acceptInviteSchema = z.object({ token: z.string().min(10) });

export function createWorkspaceRouter(
  workspaceService = createWorkspaceService({
    workspaceRepo: drizzleWorkspaceRepository,
    userRepo: drizzleUserRepository,
    emailService: defaultEmailService,
  }),
): Router {
  const router = Router();
  const inviteLimiter = createAuthRateLimiter();
  router.use(requireAuth);

  router.get('/', async (req, res, next) => {
    try {
      const result = await workspaceService.listWorkspaces(req.user!.id);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', validateRequest({ body: createWorkspaceSchema }), async (req, res, next) => {
    try {
      const result = await workspaceService.createWorkspace(
        req.user!.id,
        (req.body as { name: string }).name,
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get(
    '/:id/members',
    validateRequest({ params: workspaceIdParams }),
    async (req, res, next) => {
      try {
        const result = await workspaceService.listMembers(req.user!.id, req.params.id as string);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/:id/members/:userId',
    validateRequest({ params: memberParams, body: updateRoleSchema }),
    async (req, res, next) => {
      try {
        const result = await workspaceService.updateMemberRole(
          req.user!.id,
          req.params.id as string,
          req.params.userId as string,
          (req.body as { role: 'editor' | 'viewer' }).role,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.delete(
    '/:id/members/:userId',
    validateRequest({ params: memberParams }),
    async (req, res, next) => {
      try {
        const result = await workspaceService.removeMember(
          req.user!.id,
          req.params.id as string,
          req.params.userId as string,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/:id/invites',
    inviteLimiter,
    validateRequest({ params: workspaceIdParams, body: inviteMemberSchema }),
    async (req, res, next) => {
      try {
        const { email, role } = req.body as { email: string; role: 'editor' | 'viewer' };
        const result = await workspaceService.inviteMember(
          req.user!.id,
          req.params.id as string,
          email,
          role,
        );
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/invites/accept',
    inviteLimiter,
    validateRequest({ body: acceptInviteSchema }),
    async (req, res, next) => {
      try {
        const result = await workspaceService.acceptInvite(
          req.user!.id,
          (req.body as { token: string }).token,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export const workspaceRouter: Router = createWorkspaceRouter();
