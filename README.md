# TrackBoost

Professional, platform-safe music promotion for independent artists: a public
website, artist accounts and dashboard, a campaign submission flow, an admin
environment, test-mode payments and transactional emails.

> **Business rules built into the product:** no guaranteed streams, no bots, no
> paid playlist placements, transparent fees, and analytics that only show
> verified numbers with their source. See `CLAUDE.md` for how this is enforced.

---

## What's inside

| Area | What it does |
|---|---|
| Public website | Home, Services, Pricing, About, Contact, Privacy, Terms, Cookies. All copy and FAQs editable in the admin. |
| Artist accounts | Register, sign in/out, email verification, password reset, profile editing, data export and account deletion (GDPR). |
| Campaigns | 5-step wizard (package → release → audience → goals & artwork → review), drafts, unique campaign ID (`TB-XXXXXX`), seven statuses, confirmation email. |
| Artist dashboard | Overview stats, campaign list, campaign detail with status track, timeline, services, payments and analytics (verified data only). |
| Admin | Business overview, campaign review (approve/reject), status changes, manager assignment, dates, progress, artist-visible updates, internal notes, report uploads, verified metrics entry, artists, orders & refunds, packages, website content, contact messages, email outbox. |
| Payments | Built-in **test checkout** (default) or **Stripe Checkout in test mode** with signed webhooks. Live keys are blocked unless explicitly enabled. |
| Emails | 8 templates (welcome, verification, password reset, submitted, approved, status change, completed, payment). Stored in an outbox; sent via Resend once configured. |

## Run it on your computer (step by step)

You need **Node.js 20.9 or newer** and **PostgreSQL 15+**.

**Windows:** install Node.js LTS from <https://nodejs.org> and PostgreSQL from
<https://www.postgresql.org/download/windows/> (remember the password you choose
for the `postgres` user). **Mac:** `brew install node postgresql@16`.
**Alternative without installing PostgreSQL:** create a free Supabase project
(see `docs/DEPLOYMENT.md`, step 1) and use its connection string.

1. **Open a terminal in this folder** and install the packages:
   ```bash
   npm install
   ```
2. **Create the databases** (skip if you use Supabase). In a terminal:
   ```bash
   psql -U postgres -c "CREATE USER trackboost WITH PASSWORD 'trackboost' CREATEDB;"
   psql -U postgres -c "CREATE DATABASE trackboost OWNER trackboost;"
   psql -U postgres -c "CREATE DATABASE trackboost_test OWNER trackboost;"
   ```
3. **Create your settings file:** copy `.env.example` to `.env.local` and set
   `ADMIN_EMAIL` and `ADMIN_PASSWORD` (at least 12 characters). For a local
   preview, also set `DEMO_MODE=true`.
4. **Create the tables, packages and your admin account:**
   ```bash
   npm run db:setup
   ```
5. *(Optional)* **Add fictional demo data** to see full dashboards
   (only works with `DEMO_MODE=true`):
   ```bash
   npm run db:seed:demo
   ```
   Then sign in as `demo.artist@trackboost.test` / `Demo-artist-2026`.
6. **Start the app:**
   ```bash
   npm run dev
   ```
   Open <http://localhost:3000>. Sign in with your admin email to reach `/admin`.

**Where are my emails?** Until an email provider is connected, emails are not
delivered. Open **Admin → Email outbox** to see (and click the links in) every
verification, reset and notification email.

**How do I pay?** With `PAYMENT_PROVIDER=test`, submitting a campaign opens a
TrackBoost test checkout: "Pay (test)" marks the order paid; no card, no money.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server on port 3000 |
| `npm run build` / `npm start` | Production build / start |
| `npm run db:setup` | Apply migrations + seed packages and admin |
| `npm run db:migrate` | Apply new migrations only |
| `npm run db:generate` | Create a migration after changing `src/db/schema.ts` |
| `npm run db:seed:demo` | Add fictional demo data (DEMO_MODE=true only) |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | Browser tests (Playwright) — run `npm run build` first; wipes `TEST_DATABASE_URL` |
| `npm run test:all` | Lint, type check, unit tests, build, browser tests |

For the browser tests, install a browser once with `npx playwright install chromium`
(or point `PW_CHROME_PATH` at an installed Chrome).

## Tests

- **23 unit tests**: input validation, metric calculations, file-type detection,
  reference IDs, the live-payment safety switch, email escaping.
- **43 end-to-end tests** in a real browser covering: every public page, the
  contact form, registration and duplicate prevention, email verification,
  login errors, rate limiting, open-redirect protection, password reset
  (single-use links, other devices signed out), profile editing, drafts, the
  campaign wizard with artwork upload, test checkout, admin review/approval,
  plan & status changes with emails, internal vs. public updates, report
  upload and download, verified metrics (validation and display), refunds with
  two-step confirmation, package and content editing, artist search, messages,
  email outbox, data isolation between artists, manager vs. admin permissions,
  GDPR export and account deletion, Stripe webhook signatures/idempotency/amount
  checks/refunds, security headers, and mobile layouts without overflow.

## What still needs accounts or manual setup

See **[docs/SETUP-CHECKLIST.md](docs/SETUP-CHECKLIST.md)**. In short: a
database host (Supabase), a web host (Vercel or similar), Stripe test keys,
an email provider (Resend) with your domain, your company details in the legal
pages, and a legal review. Deployment steps: **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**.
