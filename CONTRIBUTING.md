# Contributing to CloudVault

Thank you for contributing to CloudVault!

## Repository Structure

- `apps/web` — React + TypeScript + Vite frontend
- `apps/api` — Express 5 + TypeScript modular monolith backend
- `packages/shared` — Shared Zod schemas and TypeScript types

## Development Workflow

1. Install dependencies:
   ```bash
   pnpm install
   ```
2. Start infrastructure and apps via Docker Compose:
   ```bash
   docker compose up --build
   ```
3. Or run apps locally in watch mode:
   ```bash
   pnpm dev
   ```

## Commit Guidelines

- Make one logical change per commit.
- Keep commit messages to 2–3 plain, imperative words (for example, `Add login page`).
- Do not include prefixes, emojis, or trailing punctuation.

## Verification

Before opening a pull request, ensure all checks pass:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```
