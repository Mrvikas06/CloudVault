# Changelog

## v2.0.0 (2026-12-09)

### Power Features (Phase 9)

- Starred files, recent files view, file duplication, and recursive folder copy.
- SHA-256 content hashing on upload with duplicate detection and warning dialog.
- Full file versioning with quota accounting, history panel, restore, and automatic version limit cleanup.
- Tags, color labels, streamed zip downloads for files and folders, folder-structure upload, in-app video/audio players, and storage analytics dashboard.

### Collaboration, Accounts & Platform (Phase 10)

- Email service (Mailpit locally, SMTP in production), email verification, password reset, TOTP two-factor authentication with recovery codes, active session management, and Security Settings UI.
- Team workspaces, email invitations, centralized role hierarchy (`owner`, `editor`, `viewer`), user-to-user sharing, Shared with me view, and file comments.
- Real-time SSE notifications with notification bell and email digest job.
- Admin dashboard with platform stats, user suspension/deletion, and per-user quota management.
- Programmatic API keys, account data export, account deletion with storage cleanup, PWA manifest/service worker, and i18n (`en` / `es`).

## v1.0.0 (2026-12-08)

### Features

- **Authentication & Sessions**: JWT access tokens, rotating `httpOnly` refresh cookies with family reuse detection, and protected routes.
- **Direct Object Storage**: Presigned `PUT`/`GET` and multipart uploads for MinIO locally and Cloudflare R2 in production.
- **Folders & File Management**: Nested folders, breadcrumbs, sidebar folder tree, drag-and-drop moves with cycle prevention, context menus, bulk actions, keyboard shortcuts, and image/PDF/text previews.
- **Secure Sharing**: High-entropy share tokens (hashed at rest), viewer-only permissions, expiry dates, optional passwords, access limits, revocation, and public share UI.
- **Quota, Trash, Search & Activity**: Per-user storage quota enforcement and meter, soft delete/restore/auto-purge, filename/type/date search with `Cmd/Ctrl+K` command palette, and activity feed.
- **Background Workers & Security Hardening**: BullMQ + Redis queues, magic-byte validation, `sharp` WebP thumbnails, ClamAV malware scanning with quarantine, retries & DLQ, orphan cleanup, consistency checker, Helmet CSP, strict CORS, input sanitization, upload rate limiting, and OpenAPI 3.1 docs.
- **Deployment & Quality**: Unit, API integration, and Playwright E2E tests with V8 coverage, Dockerfiles, Render & Vercel configs, CI deploy hooks, and architecture documentation.
