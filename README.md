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

## Documentation

- [Authentication Architecture](docs/auth.md)
- [Contributing Guide](CONTRIBUTING.md)

## License

MIT
