export const openApiSpec = {
  openapi: '3.1.0',
  info: {
    title: 'CloudVault API',
    version: '1.0.0',
    description:
      'Secure cloud storage API with presigned S3/R2 uploads, nested folders, expiring share links, quota enforcement, trash recovery, search, activity feed, and background ClamAV/thumbnail workers.',
  },
  servers: [{ url: '/api', description: 'CloudVault API base path' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/health': {
      get: { summary: 'Health check', security: [], responses: { 200: { description: 'OK' } } },
    },
    '/auth/register': {
      post: {
        summary: 'Register a new user',
        security: [],
        responses: { 201: { description: 'User created and session issued' } },
      },
    },
    '/auth/login': {
      post: {
        summary: 'Authenticate user',
        security: [],
        responses: { 200: { description: 'Access token and refresh cookie' } },
      },
    },
    '/files/presign': {
      post: {
        summary: 'Create presigned upload URL',
        responses: {
          201: { description: 'Presigned PUT URL and pending file record' },
          413: { description: 'Storage quota exceeded' },
        },
      },
    },
    '/files/confirm': {
      post: {
        summary: 'Confirm upload via S3 HeadObject',
        responses: { 200: { description: 'File finalized and background jobs queued' } },
      },
    },
    '/files/{id}/download': {
      get: {
        summary: 'Get presigned download URL',
        responses: {
          200: { description: 'Presigned GET URL' },
          403: { description: 'File quarantined due to detected malware' },
        },
      },
    },
    '/folders': {
      get: { summary: 'List folders', responses: { 200: { description: 'Folder list' } } },
      post: { summary: 'Create folder', responses: { 201: { description: 'Created folder' } } },
    },
    '/shares': {
      get: { summary: 'List user share links', responses: { 200: { description: 'Share list' } } },
      post: {
        summary: 'Create expiring/passworded share link',
        responses: { 201: { description: 'Created share link and token' } },
      },
    },
    '/quota': {
      get: {
        summary: 'Get user storage usage breakdown',
        responses: { 200: { description: 'Quota metrics' } },
      },
    },
    '/trash': {
      get: { summary: 'List trashed items', responses: { 200: { description: 'Trashed items' } } },
      delete: { summary: 'Empty trash', responses: { 200: { description: 'Trash emptied' } } },
    },
    '/search': {
      get: {
        summary: 'Search files and folders by name, type, and date',
        responses: { 200: { description: 'Matching files and folders' } },
      },
    },
    '/activity': {
      get: {
        summary: 'Get recent user activity feed',
        responses: { 200: { description: 'Activity events' } },
      },
    },
    '/jobs': {
      get: {
        summary: 'Get BullMQ queue & dead-letter queue status',
        responses: { 200: { description: 'Queue counts' } },
      },
    },
  },
} as const;
