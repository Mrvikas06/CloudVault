# CloudVault

Open-source cloud file storage and secure sharing platform. Built with a 100% free, open-source stack.

## Stack

- **Monorepo**: pnpm workspaces + Turborepo (`apps/web`, `apps/api`, `packages/shared`)
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, shadcn/ui, TanStack Query, Zustand
- **Backend**: Node.js 22, Express 5, TypeScript, Zod, Drizzle ORM, PostgreSQL
- **Storage**: S3-compatible object storage (MinIO locally, Cloudflare R2 in production) via presigned URLs
- **Queues & Processing**: Valkey (Redis-compatible) + BullMQ, sharp, ClamAV
- **Testing & CI**: Vitest, Supertest, Playwright, GitHub Actions

## Quick Start (Docker Compose)

1. Copy the environment template:
   ```bash
   cp .env.example .env
   ```
2. Start the entire stack:
   ```bash
   docker compose up --build
   ```
3. Open the services:
   - **Web App**: http://localhost:5173
   - **API Health**: http://localhost:4000/api/health
   - **MinIO Console**: http://localhost:9001

## Local Development

```bash
pnpm install
pnpm dev
```

## Scripts

- `pnpm dev` — start all apps in development mode
- `pnpm build` — build all packages and apps
- `pnpm lint` — run ESLint across the workspace
- `pnpm typecheck` — run TypeScript type checking
- `pnpm test` — run unit and integration tests
- `pnpm format` — format files with Prettier

## Project Structure

```text
CloudVault/
├── apps/
│   ├── api/                 # Express 5 modular monolith (auth, files, storage, users, health)
│   │   └── src/
│   │       ├── config/      # Zod-validated environment configuration
│   │       ├── db/          # Drizzle ORM client, schemas, and SQL migrations
│   │       ├── lib/         # Password hashing & JWT utilities
│   │       ├── middleware/  # Auth, validation, rate limiting, error handling
│   │       └── modules/     # Feature modules (routes, controller, service, repository)
│   └── web/                 # React 19 + Vite + Tailwind + shadcn/ui frontend
│       └── src/
│           ├── components/  # Layout shell & shadcn/ui primitives
│           ├── features/    # Feature modules (auth, files)
│           ├── lib/         # API client & formatting helpers
│           ├── stores/      # Zustand state stores (auth, theme, upload)
│           └── styles/      # Design tokens & base typography
├── packages/
│   └── shared/              # Shared Zod schemas, constants, and TypeScript types
└── docs/                    # Architecture documentation
```

## Documentation

- [Authentication Architecture](docs/auth.md)
- [Contributing Guide](docs/CONTRIBUTING.md)

## License

MIT
