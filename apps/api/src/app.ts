import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express, type Router } from 'express';
import helmet from 'helmet';
import { config } from './config/index.js';
import { AppError, errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { sanitizeInputs } from './middleware/sanitize.js';
import { docsRouter } from './docs/docs.routes.js';
import { queueDashboardRouter as defaultQueueDashboardRouter } from './jobs/queue-dashboard.routes.js';
import { activityRouter as defaultActivityRouter } from './modules/activity/activity.routes.js';
import { adminRouter as defaultAdminRouter } from './modules/admin/admin.routes.js';
import { authRouter as defaultAuthRouter } from './modules/auth/auth.routes.js';
import { collaborationRouter as defaultCollaborationRouter } from './modules/collaboration/collaboration.routes.js';
import { fileRouter as defaultFileRouter } from './modules/files/file.routes.js';
import { folderRouter as defaultFolderRouter } from './modules/folders/folder.routes.js';
import { healthRouter } from './modules/health/health.routes.js';
import { notificationRouter as defaultNotificationRouter } from './modules/notifications/notification.routes.js';
import { quotaRouter as defaultQuotaRouter } from './modules/quota/quota.routes.js';
import { searchRouter as defaultSearchRouter } from './modules/search/search.routes.js';
import { securityRouter as defaultSecurityRouter } from './modules/security/security.routes.js';
import { shareRouter as defaultShareRouter } from './modules/shares/share.routes.js';
import { localStorageRouter } from './modules/storage/local-storage.routes.js';
import { tagRouter as defaultTagRouter } from './modules/tags/tag.routes.js';
import { trashRouter as defaultTrashRouter } from './modules/trash/trash.routes.js';
import { versionRouter as defaultVersionRouter } from './modules/versions/version.routes.js';
import { workspaceRouter as defaultWorkspaceRouter } from './modules/workspaces/workspace.routes.js';

export interface AppDependencies {
  activityRouter?: Router;
  adminRouter?: Router;
  authRouter?: Router;
  collaborationRouter?: Router;
  fileRouter?: Router;
  folderRouter?: Router;
  jobsRouter?: Router;
  notificationRouter?: Router;
  quotaRouter?: Router;
  searchRouter?: Router;
  securityRouter?: Router;
  shareRouter?: Router;
  tagRouter?: Router;
  trashRouter?: Router;
  versionRouter?: Router;
  workspaceRouter?: Router;
}

export function createApp(deps: AppDependencies = {}): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
          connectSrc: ["'self'", config.corsOrigin, config.s3.publicEndpoint],
          frameAncestors: ["'none'"],
        },
      },
      crossOriginResourcePolicy: { policy: 'same-origin' },
      frameguard: { action: 'deny' },
      noSniff: true,
      referrerPolicy: { policy: 'no-referrer' },
      hsts: config.isProduction
        ? { maxAge: 31536000, includeSubDomains: true, preload: true }
        : false,
    }),
  );
  const allowedOrigins = new Set(
    config.corsOrigin
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) {
          callback(null, true);
          return;
        }
        callback(new AppError(403, 'CORS_ORIGIN_FORBIDDEN', 'Origin not allowed by CORS policy'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 600,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(sanitizeInputs);

  app.use('/api/health', healthRouter);
  app.use('/api/docs', docsRouter);
  app.use('/api/activity', deps.activityRouter ?? defaultActivityRouter);
  app.use('/api/admin', deps.adminRouter ?? defaultAdminRouter);
  app.use('/api/auth', deps.authRouter ?? defaultAuthRouter);
  app.use('/api/collaboration', deps.collaborationRouter ?? defaultCollaborationRouter);
  app.use('/api/files', deps.fileRouter ?? defaultFileRouter);
  app.use('/api/folders', deps.folderRouter ?? defaultFolderRouter);
  app.use('/api/jobs', deps.jobsRouter ?? defaultQueueDashboardRouter);
  app.use('/api/notifications', deps.notificationRouter ?? defaultNotificationRouter);
  app.use('/api/quota', deps.quotaRouter ?? defaultQuotaRouter);
  app.use('/api/search', deps.searchRouter ?? defaultSearchRouter);
  app.use('/api/security', deps.securityRouter ?? defaultSecurityRouter);
  app.use('/api/shares', deps.shareRouter ?? defaultShareRouter);
  app.use('/api/storage', localStorageRouter);
  app.use('/api/tags', deps.tagRouter ?? defaultTagRouter);
  app.use('/api/trash', deps.trashRouter ?? defaultTrashRouter);
  app.use('/api/versions', deps.versionRouter ?? defaultVersionRouter);
  app.use('/api/workspaces', deps.workspaceRouter ?? defaultWorkspaceRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
