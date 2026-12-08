# CloudVault

CloudVault is an open-source cloud file storage and secure sharing platform built with a modular monolith backend and a modern React frontend. All file transfers use presigned S3-compatible URLs so binary payloads move directly between the browser and object storage without passing through the API server.

## Capabilities

- **Authentication and Sessions**: Registration, login, and logout backed by short-lived JWT access tokens (stored in memory) and rotating opaque refresh tokens in `httpOnly` cookies with token-family reuse detection.
- **Direct Object Storage**: S3-compatible presigned `PUT` and `GET` flows (MinIO or Garage locally, Cloudflare R2 in production), including multipart uploads for files over 10 MB.
- **Server-Side Integrity and Quotas**: File type allow/block rules, path-safe storage key generation, and post-upload `HeadObject` verification to enforce real object sizes and per-user storage quotas on the backend.
- **Workspace Interface**: Responsive sidebar and top bar, light and dark themes, drag-and-drop upload queue with progress, cancel, and retry controls, and toggleable list and grid file views.

## Technology Stack

- **Monorepo**: pnpm workspaces, Turborepo
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, shadcn/ui, TanStack Query, Zustand
- **Backend**: Node.js 22, Express 5, TypeScript, Zod, Drizzle ORM, PostgreSQL
- **Storage and Queues**: S3-compatible storage (AWS SDK v3), Valkey (Redis-compatible)
- **Quality and CI**: ESLint, Prettier, Vitest, Supertest, Testing Library, GitHub Actions

## Project Structure

```text
CloudVault/
├── apps/
│   ├── api/                 # Express 5 modular monolith (auth, files, storage, users, health)
│   │   └── src/
│   │       ├── config/      # Zod-validated environment configuration
│   │       ├── db/          # Drizzle ORM client, schemas, and SQL migrations
│   │       ├── lib/         # Password hashing and JWT utilities
│   │       ├── middleware/  # Auth, validation, rate limiting, error handling
│   │       └── modules/     # Feature modules (routes, controller, service, repository)
│   └── web/                 # React 19 + Vite + Tailwind + shadcn/ui frontend
│       └── src/
│           ├── components/  # Layout shell and shadcn/ui primitives
│           ├── features/    # Feature modules (auth, files)
│           ├── lib/         # API client and formatting helpers
│           ├── stores/      # Zustand state stores (auth, theme, upload)
│           └── styles/      # Design tokens and base typography
├── packages/
│   └── shared/              # Shared Zod schemas, constants, and TypeScript types
└── docs/                    # Architecture and contribution documentation
```

## Getting Started

### Prerequisites

- Node.js 22+
- pnpm 9+
- Docker Desktop (for PostgreSQL, Valkey, and local S3-compatible storage)

### 1. Configure Environment

```bash
cp .env.example .env
```

Review `.env` and adjust credentials or `S3_*` settings if using Cloudflare R2 or a custom S3 endpoint.

### 2. Run with Docker Compose

```bash
docker compose up --build
```

- **Web App**: http://localhost:5173
- **API Health**: http://localhost:4000/api/health

### 3. Local Development

Start backing services, apply database migrations, and run all workspace apps in watch mode:

```bash
docker compose up -d postgres valkey
pnpm install
pnpm --filter @cloudvault/api db:migrate
pnpm dev
```

## Scripts

- `pnpm dev` — start all apps in development mode
- `pnpm build` — build shared packages, API, and web bundle
- `pnpm lint` — run ESLint across the workspace
- `pnpm typecheck` — run TypeScript type checking across all packages
- `pnpm test` — run unit and integration test suites
- `pnpm format` — format files with Prettier
- `pnpm format:check` — verify formatting without modifying files

## Screenshots

![CloudVault Workspace](docs/screenshots/workspace-preview.svg)

![CloudVault Public Share](docs/screenshots/share-preview.svg)

## Documentation

- [System Architecture](docs/ARCHITECTURE.md)
- [Authentication Architecture](docs/auth.md)
- [Contributing Guide](docs/CONTRIBUTING.md)

## License

[MIT](LICENSE)
