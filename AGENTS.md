# AGENTS.md

Instructions for AI coding assistants (Claude Code, Codex, Cursor, Copilot and others) working in this repository. Humans: see [README.md](./README.md).

## What this is

AdSphere is a self-hosted advertising analytics platform: Google Ads, GA4, Search Console, Meta Ads, Clarity and Yandex Metrica in one dashboard, with lead → quote → payment attribution. pnpm + Turborepo monorepo, TypeScript everywhere.

| Package | Path | Tech | Port |
|---------|------|------|------|
| `@adsphere/api` | `apps/api` | NestJS 11, Prisma 6, BullMQ | 4000, prefix `/api/v1`, Swagger at `/api/docs` |
| `@adsphere/web` | `apps/web` | Next.js 15 (App Router), React, Tailwind 3, TanStack Table, ApexCharts | 3000 |
| `@adsphere/monitor-worker` | `apps/monitor-worker` | BullMQ worker running Playwright checks | — |
| `@adsphere/shared` | `packages/shared` | Types, constants, Zod schemas | — |

## Setting it up for a user

Run these from the repository root, in order. Stop and report if a step fails.

```bash
pnpm install
cp .env.example apps/api/.env
cp .env.example apps/web/.env.local
```

Then edit `apps/api/.env`:

- Generate `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` and `ENCRYPTION_KEY` with `openssl rand -hex 32` (or `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`). Use a different value for each.
- Ask the user for `ADMIN_EMAIL`, `ADMIN_PASSWORD` (≥ 12 chars) and `ORG_NAME`. Do not invent a password for them and do not print it back.
- Set `REDIS_ENABLED=false` unless Redis is running.

```bash
pnpm db:generate
pnpm db:push
pnpm db:seed
pnpm dev
```

Verify with `curl http://localhost:4000/api/v1/health`, then tell the user to sign in at http://localhost:3000.

## Commands

| Task | Command |
|------|---------|
| Dev servers | `pnpm dev` (`pnpm dev:fresh` if ports 3000/4000 are busy) |
| Type check | `pnpm typecheck` |
| Tests (API, Jest) | `NODE_OPTIONS=--max-old-space-size=8192 pnpm test` |
| Single test file | `cd apps/api && NODE_OPTIONS=--max-old-space-size=8192 npx jest path/to/file.spec.ts` |
| Build | `pnpm build` |
| Prisma client (dev, SQLite) | `pnpm db:generate` |
| Apply schema to dev DB | `pnpm db:push` |
| Prisma client (prod, PostgreSQL) | `pnpm db:prod:generate` |
| Prod migrations | `pnpm db:prod:migrate:deploy` |

## Rules

### Secrets

- Never commit `.env`, `.env.local`, `*.db` or any real token, key or password. `.gitignore` covers them; do not weaken it.
- Every secret in `.env.example` and `.env.production.example` stays **empty**. Add new variables there with an empty value and a comment saying how to obtain it.
- There are no default credentials. The API refuses to start with a missing, short (< 32 chars) or placeholder `JWT_ACCESS_SECRET` / `ENCRYPTION_KEY` (`apps/api/src/modules/auth/utils/jwt-secret.util.ts`, `apps/api/src/infrastructure/encryption/encryption.service.ts`). Keep it that way.
- Read secrets through `ConfigService` and fail with a clear message when a required one is missing. No hard-coded fallbacks.

### Database

- `apps/api/prisma/schema.prisma` (SQLite) is the source of truth. `schema.production.prisma` is **generated** from it by `scripts/build-production-schema.mjs` — never edit it by hand.
- Schema changes need a migration under `apps/api/prisma/migrations/` that works on PostgreSQL.
- Some older columns store JSON as a string (for example `Webhook.events`): keep using `JSON.stringify` / `JSON.parse` there; new structured fields can use `Json`.

### Code

- TypeScript strict; no `any` in new code — use `unknown` and narrow.
- API: one NestJS module per feature in `apps/api/src/modules/<feature>/` (controller, service, DTOs with `class-validator`, `*.spec.ts` next to the code). Check organization access with `OrganizationAccessService.verifyAccess` before returning org data.
- Web: pages in `apps/web/src/app/dashboard/<page>/page.tsx`; call the API only through `apps/web/src/lib/api.ts`.
- UI strings go in `apps/web/src/lib/i18n.ts` with both `tr` and `en` entries. Turkish is the default language.
- Shared types and Zod schemas go in `packages/shared`.
- Immutable updates (spread), early returns, small functions, named constants instead of magic numbers.

### Before you finish

1. `pnpm typecheck` — the API and shared packages must have 0 errors. The web app has known pre-existing type errors; do not add new ones (compare the count before and after your change).
2. `NODE_OPTIONS=--max-old-space-size=8192 pnpm test` — all tests pass. Add or update tests for changed behaviour.
3. Commit messages: `type: description` with `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `perf` or `ci`.

## Where things are

| Need to change… | Look in |
|-----------------|---------|
| Google Ads sync / queries | `apps/api/src/modules/google-ads/` |
| GA4, Search Console, Meta, Clarity, Yandex | `apps/api/src/modules/{ga4,search-console,meta-ads,clarity,metrica}/` |
| Lead attribution, matching | `apps/api/src/modules/{attribution,smart-matching,identity,journey}/` |
| Quotes / payments import | `apps/api/src/modules/{quotes,payments}/` (field mapping in `utils/*-mapper.util.ts`) |
| Offline conversion upload | `apps/api/src/modules/offline-conversions/` |
| Event ingest (GTM, forms) | `apps/api/src/modules/events/` |
| Background jobs | `apps/api/src/modules/sync/` and BullMQ processors in each module |
| Auth, 2FA, JWT | `apps/api/src/modules/auth/` |
| Login page | `apps/web/src/app/auth/login/page.tsx` |
| Seed / first admin | `apps/api/prisma/seed.ts` |
| Deployment | `deploy/` and the README "Production deployment" section |
