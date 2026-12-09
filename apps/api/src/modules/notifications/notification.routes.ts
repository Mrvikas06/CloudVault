import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import { defaultNotificationService, type NotificationService } from './notification.service.js';

const notificationIdParams = z.object({ id: z.string().uuid() });

export function createNotificationRouter(
  notificationService: NotificationService = defaultNotificationService,
): Router {
  const router = Router();
  router.use(requireAuth);

  router.get('/', async (req, res, next) => {
    try {
      const result = await notificationService.listForUser(req.user!.id);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/read-all', async (req, res, next) => {
    try {
      const result = await notificationService.markAllAsRead(req.user!.id);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/:id/read',
    validateRequest({ params: notificationIdParams }),
    async (req, res, next) => {
      try {
        const result = await notificationService.markAsRead(req.user!.id, req.params.id as string);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

    const unsubscribe = notificationService.subscribe(req.user!.id, (item) => {
      res.write(`event: notification\ndata: ${JSON.stringify(item)}\n\n`);
    });

    const keepAlive = setInterval(() => {
      res.write(': ping\n\n');
    }, 25_000);

    req.on('close', () => {
      clearInterval(keepAlive);
      unsubscribe();
    });
  });

  return router;
}

export const notificationRouter: Router = createNotificationRouter();
