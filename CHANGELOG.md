# Changelog

## v1.0.0 (2026-12-08)

### Features

- **Authentication & Sessions**: JWT access tokens, rotating `httpOnly` refresh cookies with family reuse detection, and protected routes.
- **Direct Object Storage**: Presigned `PUT`/`GET` and multipart uploads for MinIO locally and Cloudflare R2 in production.
- **Folders & File Management**: Nested folders, breadcrumbs, sidebar folder tree, drag-and-drop moves with cycle prevention, context menus, bulk actions, keyboard shortcuts, and image/PDF/text previews.
- **Secure Sharing**: High-entropy share tokens (hashed at rest), viewer-only permissions, expiry dates, optional passwords, access limits, revocation, and public share UI.
- **Quota, Trash, Search & Activity**: Per-user storage quota enforcement and meter, soft delete/restore/auto-purge, filename/type/date search with `Cmd/Ctrl+K` command palette, and activity feed.
- **Background Workers & Security Hardening**: BullMQ + Redis queues, magic-byte validation, `sharp` WebP thumbnails, ClamAV malware scanning with quarantine, retries & DLQ, orphan cleanup, consistency checker, Helmet CSP, strict CORS, input sanitization, upload rate limiting, and OpenAPI 3.1 docs.
- **Deployment & Quality**: Unit, API integration, and Playwright E2E tests with V8 coverage, Dockerfiles, Render & Vercel configs, CI deploy hooks, and architecture documentation.
