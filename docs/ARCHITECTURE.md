# CloudVault System Architecture

CloudVault is a modular monolith cloud storage platform designed for direct-to-object-storage transfers, strict server-side authorization and quota enforcement, background media/security processing, and zero-cost managed hosting.

## High-Level Topology

```mermaid
flowchart LR
  Browser["React SPA (Vercel)"] -->|HTTPS / REST + JWT| API["Express 5 API (Render)"]
  Browser -->|Presigned PUT / GET| R2["Cloudflare R2 / MinIO"]
  API -->|Drizzle ORM| PG["PostgreSQL"]
  API -->|BullMQ Enqueue| Redis["Redis / Valkey"]
  Worker["Embedded or Standalone BullMQ Worker"] -->|Consume Jobs| Redis
  Worker -->|Read / Write Thumbnails & Scan| R2
  Worker -->|INSTREAM TCP 3310| ClamAV["ClamAV Daemon"]
  Worker -->|Update Scan / Thumbnail Status| PG
```

## Core Flows

1. **Direct Presigned Upload**
   - Client requests `POST /api/files/presign` (or `/multipart/init` for files > 10 MB).
   - API validates MIME/extension rules, checks per-user storage quota (`activeBytes + trashedBytes`), creates a `pending` file record, and returns a short-lived presigned S3/R2 `PUT` URL.
   - Browser uploads bytes directly to object storage.
   - Client calls `POST /api/files/confirm`, which verifies actual size via S3 `HeadObject`, re-checks quota, marks the file `ready`, logs an `upload` activity event, and enqueues BullMQ background jobs.

2. **Background Processing Pipeline**
   - `validate-upload`: Re-checks object existence, size integrity, and magic-byte signatures (rejecting spoofed executables).
   - `generate-thumbnail`: Resizes images to `256x256` WebP via `sharp` and uploads `.thumb.webp` to object storage.
   - `malware-scan`: Streams file bytes to ClamAV (`zINSTREAM`); infected files are flagged `isQuarantined = true` and blocked from all downloads, previews, and share links.
   - **Reliability**: Exponential backoff retries (`3–4` attempts) with a Dead-Letter Queue (`file-jobs-dlq`), plus scheduled `orphan-cleanup` and `consistency-check` maintenance jobs.

3. **Secure Sharing & Soft Delete**
   - Share links generate high-entropy random tokens; only SHA-256 `tokenHash` is stored in PostgreSQL.
   - Supports viewer-only access, optional bcrypt-hashed passwords, expiry timestamps, max access limits, revocation, and per-IP rate limiting.
   - Soft-deleted items move to Trash (still counted toward quota), can be restored (falling back to root if the parent folder is trashed), or permanently purged from both PostgreSQL and object storage.

## Security Hardening

- **Headers & CORS**: Helmet CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and strict origin allowlist CORS.
- **Input Sanitization**: Recursive stripping of null bytes, control characters, and prototype-pollution keys (`__proto__`, `constructor`, `prototype`).
- **Abuse Controls**: Rate limiters on auth, public share links, and upload presign endpoints.
- **API Documentation**: Live OpenAPI 3.1 spec served at `/api/docs` and `/api/docs/openapi.json`.

## Free-Tier Deployment Targets

- **Web**: Vercel (`vercel.json`)
- **API + Embedded Worker**: Render (`render.yaml`, Docker runtime, `RUN_EMBEDDED_WORKER=true`)
- **Object Storage**: Cloudflare R2 (`S3_REGION=auto`, path-style + `WHEN_REQUIRED` checksums)
- **Database & Queue**: Managed PostgreSQL (Render/Neon) + Managed Redis (Upstash/Valkey)
