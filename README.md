# AdSphere

Enterprise advertising analytics platform. Unified dashboard for **Google Ads**, **GA4**, **Search Console**, **Meta Ads**, and **Microsoft Clarity**.

It follows a lead from the first ad click through quotes and payments, so you can see real revenue per campaign instead of platform-reported conversions. Quote and payment data come from any system that exposes them as JSON (see *Quote and payment APIs* below).

## Tech Stack

Stack documentation is split by layer:

| Layer | Doc | Path |
|-------|-----|------|
| Backend | [docs/stack/backend.md](./docs/stack/backend.md) | `apps/api` |
| Frontend | [docs/stack/frontend.md](./docs/stack/frontend.md) | `apps/web` |
| Shared | [docs/stack/shared.md](./docs/stack/shared.md) | `packages/shared` |
| Deploy | [docs/stack/deploy.md](./docs/stack/deploy.md) | `deploy/` |

**Summary:** TypeScript everywhere (NestJS API + Next.js/React UI + shared package). Deploy uses Bash, Nginx, and PM2 on Ubuntu.

See also: [docs/stack/README.md](./docs/stack/README.md)

## Project Structure

```
apps/
  api/          NestJS backend
  web/          Next.js frontend
packages/
  shared/       Shared types, constants, Zod schemas
deploy/
  ecosystem.config.cjs   PM2 process config
  nginx/adsphere.conf    Nginx reverse proxy
  scripts/ubuntu-setup.sh
```

## Phase 4 (Current)

Enterprise analytics modules — all backed by synced Google Ads + GA4 API data (no mock data).

### Analytics pages
- Landing Page Analytics (`/dashboard/landing-pages`) — sessions, bounce, engagement, CTA/WhatsApp/form/phone events
- Funnel Analytics (`/dashboard/funnel`) — impression → sale funnel with drop-off
- Keyword Explorer (`/dashboard/keywords`) — search, sort, CSV/Excel export
- UTM Explorer (`/dashboard/utm`)
- Device Analytics (`/dashboard/device`)
- Country Analytics (`/dashboard/country`)
- Hourly Analytics (`/dashboard/hourly`) — 24h chart + heatmap

### Enterprise features
- ROAS panel + budget forecast + performance score on main dashboard
- Notification Center (`/dashboard/notifications`)
- AI Chat (`/dashboard/ai-chat`) — answers only from synced org data
- Health Score (`/dashboard/health`) — integrations, token, cron, queue, API
- Scheduled Reports (`/dashboard/scheduled-reports`) — daily/weekly/monthly + email
- White Label (`/dashboard/white-label`)
- Webhooks (`/dashboard/webhooks`)
- Audit Dashboard (`/dashboard/audit`)
- Organization Switcher in sidebar header

### New API routes (additive)
- `GET /analytics/*/:organizationId` — landing-pages, funnel, keywords, utm, device, country, hourly, roas, budget-forecast, performance-score
- `GET/POST/PATCH/DELETE /notifications/*`
- `POST/GET /ai-chat/:organizationId`
- `GET /health-score/:organizationId`
- CRUD `/scheduled-reports`, `/white-label`, `/webhooks`, `GET /audit/:organizationId`

## Phase 3 (Completed)

- PDF / Excel / CSV campaign report export (authenticated download)
- Global search API (`/search/:organizationId`) — campaigns, keywords, GSC queries, Meta campaigns
- Campaign filters (status + name search)
- Alert rule UI — create, toggle, delete
- Full Turkish-first i18n (TR default, EN toggle in header)
- Meta Ads + Clarity advanced charts on Analytics page
- Morning AI auto-report cron (07:00 daily via BullMQ, requires Redis + OPENAI_API_KEY)

## Phase 2 (Completed)

- GA4 Data API module (properties, daily metrics, traffic sources)
- Google Search Console module (sites, queries sync)
- Meta Ads module (Graph API campaign insights)
- Microsoft Clarity module (session metrics)
- BullMQ hourly sync jobs with retry
- Alerts engine (CTR, CPC, spend, conversions, paused campaigns)
- OpenAI analysis module
- Reports export (CSV, JSON summary)
- ApexCharts analytics dashboard
- TanStack Table campaigns view
- Multi-language UI (TR / EN toggle)
- Extended integrations panel

## Phase 1 (Completed)

- Monorepo infrastructure
- Authentication (register, login, logout, forgot/reset password, 2FA, Google OAuth)
- Organization system
- Google Ads OAuth + API integration (campaigns, keywords, dashboard metrics)
- Premium dashboard UI skeleton

## Local Development (Windows / macOS / Linux)

### Prerequisites

- Node.js 20+ LTS
- pnpm 10+
- Redis 7+ (BullMQ queue — optional for basic auth testing if Redis is down, API may warn on startup)

**Dev database:** SQLite — no PostgreSQL install required. Database file: `apps/api/prisma/dev.db`

**Production database:** PostgreSQL on Ubuntu (see deployment section)

### 1. Install dependencies

```bash
pnpm install
```

### 2. Configure environment

```bash
cp .env.example apps/api/.env
cp .env.example apps/web/.env.local
```

Edit `apps/api/.env` — by default SQLite is used:

```
DATABASE_URL=file:./prisma/dev.db
```

When PostgreSQL is ready on Ubuntu, change `apps/api/prisma/schema.prisma` provider to `postgresql`, update `DATABASE_URL`, then run `pnpm db:push`.

Generate secrets:

```bash
openssl rand -hex 32   # JWT_ACCESS_SECRET
openssl rand -hex 32   # JWT_REFRESH_SECRET
openssl rand -hex 32   # ENCRYPTION_KEY
```

### 3. Database setup

```bash
pnpm db:generate
pnpm db:push
```

### 4. Start development

```bash
pnpm dev
```

- Frontend: http://localhost:3000
- API: http://localhost:4000/api/v1
- Health: http://localhost:4000/api/v1/health

### 5. First-run maintenance (backfill & sync)

With `pnpm dev` running, apply schema changes and seed if needed:

```bash
pnpm db:push
pnpm db:seed
```

Then run all maintenance tasks (timeline backfill, attribution, quotes, data quality, org sync):

```bash
pnpm ops:setup
```

Individual tasks:

| Command | Description |
|---------|-------------|
| `pnpm ops:backfill` | Timeline + attribution backfill |
| `pnpm ops:quotes` | Quote API sync |
| `pnpm ops:quality` | Data quality report |
| `pnpm ops:org-sync` | Org-scoped sync (quotes/payments/email) |

Same actions are available in the UI under **Integrations → Bakım ve veri doldurma**.

The seed creates the first admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD` (and the organization name from `ORG_NAME`). If they are not set it falls back to `admin@adsphere.io` / `Admin123!` — set your own values before exposing the panel anywhere.

### Quote and payment APIs

AdSphere can pull quotes and payments from your own CRM or billing system and match them to ad clicks.

| Variable | Purpose |
|----------|---------|
| `QUOTE_API_BASE_URL`, `QUOTE_API_QUOTES_PATH` | Endpoint that returns quotes as a JSON array (or `{ data: [...] }`) |
| `QUOTE_API_TOKEN`, `QUOTE_API_AUTH_HEADER` | Token, sent as `Authorization: Bearer` or, with `x-api-key`, as `X-Api-Key` |
| `PAYMENT_API_BASE_URL`, `PAYMENT_API_TOKEN`, `PAYMENT_API_PAYMENTS_PATH` | Endpoint that returns payments |

Field names are mapped flexibly (for example `contactId`, `customerId`, `amount`, `currency`, `status`); see `apps/api/src/modules/quotes/utils/quote-mapper.util.ts` and `payments/utils/payment-mapper.util.ts`.

### Tests

```bash
NODE_OPTIONS=--max-old-space-size=8192 pnpm test
```

The API test suite type-checks through ts-jest and needs more than the default Node heap.

## Ubuntu Production Deployment

### 1. Run server setup script

```bash
sudo bash deploy/scripts/ubuntu-setup.sh
```

This installs: Node.js LTS, pnpm, PM2, Nginx, PostgreSQL, Redis.

### 2. Deploy application

```bash
sudo mkdir -p /var/www/adsphere
sudo chown -R $USER:$USER /var/www/adsphere
git clone <your-repo> /var/www/adsphere
cd /var/www/adsphere
cp .env.example apps/api/.env
cp .env.example apps/web/.env.local
# Edit env files with production values
pnpm install
pnpm build
cd apps/api && pnpm db:push
```

### 3. Start with PM2

```bash
pm2 start deploy/ecosystem.config.cjs
pm2 save
pm2 startup
```

### 4. Configure Nginx

```bash
sudo cp deploy/nginx/adsphere.conf /etc/nginx/sites-available/adsphere
sudo ln -s /etc/nginx/sites-available/adsphere /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### 5. SSL (recommended)

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

## Google API Setup

1. Create a project in [Google Cloud Console](https://console.cloud.google.com/)
2. Enable **Google Ads API**
3. Create OAuth 2.0 credentials (Web application)
4. Authorized redirect URI: `https://your-domain.com/api/v1/auth/google/callback`
5. Apply for a [Google Ads Developer Token](https://developers.google.com/google-ads/api/docs/get-started/dev-token)
6. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_ADS_DEVELOPER_TOKEN` in `.env`

## API Endpoints (Phase 1)

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/auth/register` | Register |
| POST | `/auth/login` | Login |
| POST | `/auth/refresh` | Refresh token |
| POST | `/auth/logout` | Logout |
| POST | `/auth/forgot-password` | Password reset request |
| POST | `/auth/reset-password` | Reset password |
| GET | `/auth/me` | Current user |
| POST | `/auth/2fa/setup` | Setup 2FA |
| POST | `/auth/2fa/enable` | Enable 2FA |
| POST | `/auth/2fa/disable` | Disable 2FA |
| GET | `/auth/google` | Google OAuth |
| GET | `/organizations` | User organizations |
| GET | `/google-ads/customers/:orgId` | List Google Ads accounts |
| POST | `/google-ads/connect/:orgId/:customerId` | Link account |
| POST | `/google-ads/sync/:accountId` | Sync data |
| GET | `/google-ads/dashboard/:accountId` | Dashboard metrics |
| GET | `/google-ads/campaigns/:accountId` | Campaign list |
| GET | `/health` | Health check |

## Next Phases

- Role-based access enforcement (AGENCY / CLIENT / VIEWER)
- Email alert delivery on notification events
- Multi-organization agency hierarchy UI
- PostgreSQL production migration tooling

## License

[MIT](./LICENSE)
