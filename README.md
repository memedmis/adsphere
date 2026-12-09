# AdSphere

Self-hosted advertising analytics. One dashboard for **Google Ads**, **GA4**, **Search Console**, **Meta Ads**, **Microsoft Clarity** and **Yandex Metrica**, plus lead-to-revenue attribution: AdSphere follows a lead from the first ad click through quotes and payments, so you see real revenue per campaign instead of platform-reported conversions.

- **Stack:** TypeScript monorepo — NestJS API, Next.js 15 web app, Prisma (SQLite in development, PostgreSQL in production), Redis + BullMQ for background jobs.
- **UI language:** Turkish by default, English toggle in the header.
- **License:** [MIT](./LICENSE)

> **Using an AI assistant?** Point it at [AGENTS.md](./AGENTS.md). It lists the exact commands, the rules for secrets and the project layout in a compact form.

---

## Contents

1. [Features](#features)
2. [Quick start (local)](#quick-start-local)
3. [Environment variables](#environment-variables)
4. [Connecting data sources](#connecting-data-sources)
5. [Commands](#commands)
6. [Project structure](#project-structure)
7. [Production deployment (Ubuntu)](#production-deployment-ubuntu)
8. [API overview](#api-overview)
9. [Troubleshooting](#troubleshooting)
10. [Contributing](#contributing)

---

## Features

**Analytics** (all pages read synced API data, no mock data unless `DEMO_DATA_ENABLED=true`)

| Page | Path | What it shows |
|------|------|---------------|
| Dashboard | `/dashboard` | Spend, conversions, ROAS, budget forecast, performance score |
| Campaigns | `/dashboard/campaigns` | Campaign table with filters, CSV / Excel / PDF export |
| Keywords | `/dashboard/keywords` | Search, sort and export keywords |
| Landing pages | `/dashboard/landing-pages` | Sessions, bounce, engagement, CTA / form / phone / WhatsApp events |
| Funnel | `/dashboard/funnel` | Impression → click → lead → quote → sale, with drop-off |
| UTM, device, country, hourly | `/dashboard/utm`, `/device`, `/country`, `/hourly` | Breakdowns, hourly heatmap |

**Attribution and revenue**

- Captures `gclid`, UTM parameters and site events (GTM or form webhooks) per lead.
- Pulls quotes and payments from your own CRM or billing system over JSON and matches them to ad clicks.
- Sends offline conversions back to Google Ads so bidding learns from real sales.
- Optional sources: Bitrix24 deals, form e-mails read over IMAP.

**Operations**

- Alerts (CTR, CPC, spend, conversions, paused campaigns), notification centre, Telegram notifications.
- Site monitoring with PageSpeed / Lighthouse and an optional Playwright worker.
- Scheduled reports by e-mail, webhooks, audit log, white-label settings.
- AI chat and a daily AI summary that answer only from your synced data (needs `OPENAI_API_KEY`).
- Login with e-mail + password and optional 2FA (TOTP). Google OAuth is used only to connect data sources.

---

## Quick start (local)

Works on Windows, macOS and Linux. You do **not** need PostgreSQL or Redis for local development.

### Prerequisites

- Node.js 20 or newer
- pnpm 10 (`corepack enable` then `corepack prepare pnpm@10.12.1 --activate`)
- Optional: Redis 7 (only for background jobs; set `REDIS_ENABLED=false` without it)

### 1. Install

```bash
git clone https://github.com/memedmis/adsphere.git
cd adsphere
pnpm install
```

### 2. Create the environment files

```bash
cp .env.example apps/api/.env
cp .env.example apps/web/.env.local
```

Every secret in `.env.example` is intentionally **empty**. Fill in at least these in `apps/api/.env`:

```bash
# Generate each value separately:
openssl rand -hex 32   # → JWT_ACCESS_SECRET
openssl rand -hex 32   # → JWT_REFRESH_SECRET
openssl rand -hex 32   # → ENCRYPTION_KEY
```

```dotenv
JWT_ACCESS_SECRET=<64 hex characters>
JWT_REFRESH_SECRET=<64 hex characters>
ENCRYPTION_KEY=<64 hex characters>
ADMIN_EMAIL=you@example.com
ADMIN_PASSWORD=<at least 12 characters>
ORG_NAME=My Company
REDIS_ENABLED=false        # set to true if Redis is running
```

No `openssl`? Use `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

The API **refuses to start** if `JWT_ACCESS_SECRET` or `ENCRYPTION_KEY` is missing, shorter than 32 characters or still an example value. There are no default login credentials: the seed stops if `ADMIN_EMAIL` / `ADMIN_PASSWORD` are not set.

### 3. Create the database and the first admin

```bash
pnpm db:generate   # Prisma client
pnpm db:push       # creates apps/api/prisma/dev.db (SQLite)
pnpm db:seed       # creates the admin user and organization from your .env
```

### 4. Run

```bash
pnpm dev
```

| Service | URL |
|---------|-----|
| Web app | http://localhost:3000 |
| API | http://localhost:4000/api/v1 |
| Health check | http://localhost:4000/api/v1/health |
| API docs (Swagger) | http://localhost:4000/api/docs |

Sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`, then open **Integrations** to connect data sources.

### 5. Optional: backfill and sync

With `pnpm dev` running:

```bash
pnpm ops:setup     # timeline backfill, attribution, quotes, data quality, org sync
```

The same actions are in the UI under **Integrations → Bakım ve veri doldurma** (maintenance).

---

## Environment variables

`.env.example` is the full, commented reference. The API reads `apps/api/.env`; the web app reads `apps/web/.env.local` (only the `NEXT_PUBLIC_*` values matter there).

### Required

| Variable | Example / how to get it | Notes |
|----------|------------------------|-------|
| `DATABASE_URL` | `file:./prisma/dev.db` | PostgreSQL URL in production |
| `JWT_ACCESS_SECRET` | `openssl rand -hex 32` | ≥ 32 chars, not a placeholder |
| `JWT_REFRESH_SECRET` | `openssl rand -hex 32` | Keep it set; reserved for refresh-token signing |
| `ENCRYPTION_KEY` | `openssl rand -hex 32` | Encrypts stored OAuth tokens. Changing it means reconnecting Google accounts |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | your values | Used by `pnpm db:seed` and `pnpm ops:*`. Password ≥ 12 chars |
| `NEXT_PUBLIC_API_URL` | `http://localhost:4000/api/v1` | Web → API base URL |

### Optional (enable a feature by filling its group)

| Feature | Variables |
|---------|-----------|
| Background jobs | `REDIS_ENABLED`, `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD` |
| Google Ads, GA4, Search Console | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`, `GOOGLE_ADS_DEVELOPER_TOKEN`, `GOOGLE_ADS_LOGIN_CUSTOMER_ID` |
| Meta Ads | `META_APP_ID`, `META_APP_SECRET` |
| Microsoft Clarity | `CLARITY_PROJECT_ID`, `CLARITY_API_TOKEN` |
| Yandex Metrica | `YANDEX_METRICA_OAUTH_TOKEN`, `YANDEX_METRICA_COUNTER_ID` |
| Site events (GTM / forms) | `EVENTS_INGEST_SECRET` — sent as header `X-AdSphere-Event-Key` |
| Quotes API | `QUOTE_API_BASE_URL`, `QUOTE_API_TOKEN`, `QUOTE_API_AUTH_HEADER`, `QUOTE_API_QUOTES_PATH` |
| Payments API | `PAYMENT_API_BASE_URL`, `PAYMENT_API_TOKEN`, `PAYMENT_API_PAYMENTS_PATH` |
| Bitrix24 | `BITRIX24_WEBHOOK_URL` |
| Form e-mails (IMAP) | `EMAIL_INBOX_ENABLED`, `EMAIL_IMAP_*` |
| E-mail sending | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` |
| AI chat / summaries | `OPENAI_API_KEY` |
| Telegram notifications | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `MONITOR_TELEGRAM_ENABLED` |
| PageSpeed monitoring | `PAGESPEED_API_KEY`, `MONITOR_PAGESPEED_*` |
| Playwright monitor worker | `MONITOR_WORKER_SECRET` (same value for API and worker) |
| Demo data | `DEMO_DATA_ENABLED=true` shows sample metrics |

Never commit real `.env` files. `.gitignore` already excludes them.

---

## Connecting data sources

### Google Ads, GA4, Search Console

1. In [Google Cloud Console](https://console.cloud.google.com/) create a project and enable **Google Ads API**, **Google Analytics Data API** and **Search Console API**.
2. Create an **OAuth 2.0 Client ID** (type: Web application).
3. Add the redirect URI: `http://localhost:4000/api/v1/auth/google/callback` (in production: `https://<your-domain>/api/v1/auth/google/callback`).
4. Apply for a [Google Ads developer token](https://developers.google.com/google-ads/api/docs/get-started/dev-token) in your manager (MCC) account.
5. Fill `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_ADS_DEVELOPER_TOKEN` and, if you use a manager account, `GOOGLE_ADS_LOGIN_CUSTOMER_ID` (digits only).
6. Restart the API, open **Integrations** and click **Connect Google**.

### Quote and payment APIs

AdSphere can pull quotes and payments from any system that returns them as JSON and match them to ad clicks.

| Variable | Purpose |
|----------|---------|
| `QUOTE_API_BASE_URL` + `QUOTE_API_QUOTES_PATH` | Endpoint returning quotes as a JSON array or `{ "data": [...] }` |
| `QUOTE_API_TOKEN` + `QUOTE_API_AUTH_HEADER` | Sent as `Authorization: Bearer <token>`, or as `X-Api-Key: <token>` when `QUOTE_API_AUTH_HEADER=x-api-key` |
| `PAYMENT_API_BASE_URL` + `PAYMENT_API_PAYMENTS_PATH` + `PAYMENT_API_TOKEN` | Endpoint returning payments |

Field names are matched flexibly (for example `id`, `contactId` / `customerId`, `phone`, `email`, `amount`, `currency`, `status`, `createdAt`). See `apps/api/src/modules/quotes/utils/quote-mapper.util.ts` and `apps/api/src/modules/payments/utils/payment-mapper.util.ts` for the exact list.

### Site events (GTM or form webhooks)

Send events from Google Tag Manager or your form handler. Include the visitor's `gclid` and UTM values so the lead can be attributed.

```bash
curl -X POST "http://localhost:4000/api/v1/events/ingest/<organizationId>" \
  -H "Content-Type: application/json" \
  -H "X-AdSphere-Event-Key: <EVENTS_INGEST_SECRET>" \
  -d '{"source":"FORM","eventType":"FORM_SUBMIT","email":"lead@example.com","gclid":"<gclid>","utmSource":"google","utmCampaign":"spring-sale"}'
```

- Batch endpoint: `POST /api/v1/events/ingest/<organizationId>/batch` with `{ "events": [ ... ] }`.
- `source` values: `WEBSITE`, `GTM`, `FORM`, `WHATSAPP`, `PHONE`, `EMAIL`, … Event types: `PAGE_VIEW`, `CTA_CLICK`, `WHATSAPP_CLICK`, `PHONE_CLICK`, `FORM_START`, `FORM_SUBMIT`, `LEAD_CREATED`, … The full lists are the `EventSource` and `MarketingEventType` enums in `apps/api/prisma/schema.prisma`.

---

## Commands

Run from the repository root.

| Command | What it does |
|---------|--------------|
| `pnpm dev` | API (port 4000) and web (port 3000) in watch mode |
| `pnpm dev:fresh` | Frees ports 3000 / 4000, then `pnpm dev` |
| `pnpm build` | Production build of all packages |
| `pnpm typecheck` | TypeScript check of all packages |
| `pnpm test` | API unit tests (Jest). Needs `NODE_OPTIONS=--max-old-space-size=8192` |
| `pnpm db:generate` | Generate the Prisma client (SQLite schema) |
| `pnpm db:push` | Apply the schema to the dev database |
| `pnpm db:seed` | Create or reset the admin user from `.env` |
| `pnpm db:studio` | Browse the database in Prisma Studio |
| `pnpm db:prod:generate` | Generate the Prisma client for PostgreSQL |
| `pnpm db:prod:migrate:deploy` | Apply migrations to the production PostgreSQL database |
| `pnpm ops:setup` | Run all maintenance tasks against the running API |
| `pnpm ops:backfill` / `ops:quotes` / `ops:quality` / `ops:org-sync` | Single maintenance task |
| `pnpm monitor:worker` | Start the optional Playwright monitor worker |

---

## Project structure

```
apps/
  api/                 NestJS API (port 4000, prefix /api/v1)
    prisma/            schema.prisma (SQLite, source of truth), migrations, seed.ts
    src/modules/       one folder per feature: google-ads, ga4, quotes, payments, attribution, ...
    scripts/           ops CLI, production schema builder, migration verifier
  web/                 Next.js app (port 3000)
    src/app/dashboard/ one folder per dashboard page
    src/lib/api.ts     typed API client
    src/lib/i18n.ts    Turkish and English UI strings
  monitor-worker/      optional BullMQ worker that runs Playwright site checks
packages/
  shared/              types, constants and Zod schemas shared by API and web
deploy/
  ecosystem.config.cjs PM2 processes
  nginx/               reverse proxy config
  scripts/             Ubuntu setup script
docs/stack/            per-layer notes (Turkish)
```

---

## Production deployment (Ubuntu)

### 1. Server packages

```bash
sudo bash deploy/scripts/ubuntu-setup.sh   # Node.js LTS, pnpm, PM2, Nginx, PostgreSQL, Redis
```

### 2. Application

```bash
sudo mkdir -p /var/www/adsphere && sudo chown -R $USER:$USER /var/www/adsphere
git clone https://github.com/memedmis/adsphere.git /var/www/adsphere
cd /var/www/adsphere
cp .env.production.example apps/api/.env
cp .env.production.example apps/web/.env.local
# Fill in the secrets (see "Required" above) and DATABASE_URL=postgresql://...
pnpm install --frozen-lockfile
pnpm db:prod:generate          # Prisma client for PostgreSQL
pnpm db:prod:migrate:deploy    # create / update tables
pnpm db:seed                   # first admin
pnpm build
```

### 3. Processes and reverse proxy

```bash
pm2 start deploy/ecosystem.config.cjs && pm2 save && pm2 startup
sudo cp deploy/nginx/adsphere.conf /etc/nginx/sites-available/adsphere
sudo ln -s /etc/nginx/sites-available/adsphere /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo apt install certbot python3-certbot-nginx && sudo certbot --nginx -d your-domain.com
```

Set `APP_URL`, `API_URL`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_APP_URL` and `GOOGLE_CALLBACK_URL` to your public domain before `pnpm build`; the web app bakes `NEXT_PUBLIC_*` values in at build time.

---

## API overview

All routes are under `/api/v1` and, except auth, health and event ingest, need `Authorization: Bearer <access token>`. Interactive OpenAPI (Swagger) docs: http://localhost:4000/api/docs.

| Area | Routes |
|------|--------|
| Auth | `POST /auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password`, `GET /auth/me`, `/auth/2fa/*` |
| Organizations | `GET /organizations` |
| Google Ads | `/google-ads/customers/:orgId`, `/google-ads/connect/:orgId/:customerId`, `/google-ads/sync/:accountId`, `/google-ads/dashboard/:accountId`, `/google-ads/campaigns/:accountId` |
| Analytics | `GET /analytics/{landing-pages,funnel,keywords,utm,device,country,hourly,roas,budget-forecast,performance-score}/:organizationId` |
| Other | `/notifications/*`, `/ai-chat/:organizationId`, `/health-score/:organizationId`, `/scheduled-reports`, `/white-label`, `/webhooks`, `/audit/:organizationId`, `/search/:organizationId` |
| Health | `GET /health` |

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| API exits with `JWT_ACCESS_SECRET must be at least 32 characters` or `ENCRYPTION_KEY ...` | Generate the value with `openssl rand -hex 32` and put it in `apps/api/.env` |
| `pnpm db:seed` stops with `ADMIN_EMAIL is not set` | Add `ADMIN_EMAIL` and `ADMIN_PASSWORD` (≥ 12 chars) to `apps/api/.env` |
| Redis connection errors in the log | Start Redis, or set `REDIS_ENABLED=false` (background jobs are then off) |
| `EADDRINUSE` on 3000 or 4000 | `pnpm dev:fresh` |
| Jest runs out of memory | `NODE_OPTIONS=--max-old-space-size=8192 pnpm test` |
| Google connect fails with `redirect_uri_mismatch` | The redirect URI in Google Cloud must equal `GOOGLE_CALLBACK_URL` exactly |
| Prisma errors about `sqlite` in production | Run `pnpm db:prod:generate` before `pnpm build` |

---

## Contributing

Issues and pull requests are welcome.

1. Fork, create a branch, make the change.
2. `pnpm typecheck` and `NODE_OPTIONS=--max-old-space-size=8192 pnpm test` must pass.
3. Do not commit `.env` files, databases or real customer data.
4. Commit messages follow `type: description` (`feat`, `fix`, `refactor`, `docs`, `test`, `chore`).

## License

[MIT](./LICENSE)
