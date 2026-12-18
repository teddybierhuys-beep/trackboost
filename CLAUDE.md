# TrackBoost — guide for Claude Code sessions

Music promotion SaaS for independent artists. Next.js 15 (App Router) +
TypeScript + Tailwind v4 + PostgreSQL via Drizzle ORM. The owner is not a
programmer: explain decisions plainly, don't ask about minor technical details,
and never claim something works without running it.

## Non-negotiable business rules (enforce in code, copy and data)

1. Never sell or promise streams, listeners, followers or playlist placements.
2. No bots, fake listeners, artificial streaming; never pay curators for placement.
3. Fees and advertising spend are always shown separately and transparently.
4. **Never invent, estimate or simulate analytics.** Every number in
   `campaign_metrics` has a `source` (`ad_platform` | `manual` | `integration`)
   and a `source_detail`, and the UI always shows it. Missing data is shown as
   "Not available", never as 0. No fake testimonials, stats or partners.
5. Demo data only via `scripts/seed-demo.ts`, which refuses unless `DEMO_MODE=true`,
   and is labelled "(demo)" / "DEMO DATA (fictional)".
6. Payments: TEST MODE only. `src/lib/payments/stripe.ts` refuses `sk_live_` keys
   unless `ALLOW_LIVE_PAYMENTS=true`. Never change that default or enable live
   payments without the owner's explicit approval. Never store card data.

## Architecture

```
src/
  app/
    (site)/        public pages (layout: header, footer, cookie notice)
    (auth)/        login, register, forgot/reset password, verify-email
    dashboard/     artist area (requireUser)
    admin/         staff area (requireStaff; some pages requireAdmin)
    checkout/test/ built-in test checkout (PAYMENT_PROVIDER=test only)
    api/files/[id] authorised file download
    api/webhooks/stripe  signed Stripe webhook (only way a Stripe payment becomes "paid")
  actions/         server actions ("use server"): auth, campaigns, profile, admin, checkout, contact
  components/      ui/ (design system), site/ (public), admin/, shared app components
  db/schema.ts     Drizzle schema — single source of truth for tables
  lib/
    auth/          password (bcrypt), session (DB sessions, httpOnly cookie), tokens, guards
    payments/      provider abstraction (test | stripe), refunds, safety switch
    email/         templates + sender (outbox | resend); every email logged in email_outbox
    campaigns.ts   campaign data access with viewer-based authorisation
    validation.ts  zod schemas shared by client and server
    content.ts     editable site content (site_content table, defaults in content-defaults.ts)
drizzle/           SQL migrations (0001 enables RLS + triggers + CHECK constraints)
scripts/           migrate, seed, seed-demo
tests/unit         Vitest;  tests/e2e  Playwright (wipes TEST_DATABASE_URL)
```

### Key decisions
- **Own auth instead of Supabase Auth**: runs and is testable anywhere (local
  Postgres, Supabase, Neon…). Sessions: random 32-byte token in an httpOnly
  `tb_session` cookie; only its SHA-256 is stored. Verification/reset tokens are
  single-use, hashed, expiring. Password reset revokes all sessions.
- **Authorisation is server-side, per request**: every page calls a guard
  (`requireUser/requireStaff/requireAdmin`), every server action calls
  `assertUser/assertStaff/assertAdmin`. `middleware.ts` is only an optimistic
  redirect. Layout checks do NOT protect server actions — always guard actions.
- Roles: `artist`, `manager` (campaigns, artists, messages), `admin` (+ packages,
  content, orders/refunds, email outbox, roles).
- Artists only see their own rows; internal notes (`campaign_updates.visibility =
  'internal'`) are never shown or exported to artists. Return 404 (not 403) for
  other people's resources.
- **RLS**: enabled on all tables with no policies and access revoked from
  Supabase's `anon`/`authenticated` roles. The app connects as table owner.
- Files (artwork, reports) are stored in Postgres `files.data` (bytea), type
  checked by magic bytes, served via `/api/files/[id]` with auth checks.
- Campaigns snapshot `package_name` and `package_price_cents` at submission.
- Rate limiting is stored in Postgres (`rate_limits`) so it works on serverless.
- **Curator pitches** (admin only): `curators` (must have a public submission
  source; opt-out honoured everywhere) and `curator_pitches` (unique per
  curator + Spotify track ID, so a track is never pitched twice). "Send all"
  runs in the browser and calls `sendNextPitchAction` per email; the server
  enforces `PITCH_DAILY_LIMIT`/`PITCH_INTERVAL_SECONDS` under an advisory lock.
  Pitch text must say no payment is involved; an opt-out line is always added.
- Submitting a campaign: status `submitted` + order `pending` → checkout. Payment
  success is applied by `markPaymentSucceeded` (idempotent, checks amount).

## Coding standards

- TypeScript strict; no `any`. Validate ALL input with zod in `lib/validation.ts`.
- Server-only modules import `"server-only"`. Secrets only via `lib/env.ts`.
- Forms: client component + `useActionState` + server action returning `FormState`
  (`{ ok, message, errors, values }`). Show field errors via `<Field error>`.
- UI: reuse `components/ui/*` (Button/ButtonLink, Field/Input/Select/Textarea,
  SubmitButton, Badge/StatusBadge, PageHeader, Section, Stat, EmptyState,
  ConfirmButton for irreversible actions). Dark theme tokens in `globals.css`
  (`ink-*`, `fg*`, `violet-*`, `blue-*`). Restrained motion; respect
  `prefers-reduced-motion`. Keep copy in English (international audience).
- Charts: `components/metric-chart.tsx` — one metric per chart, one axis,
  empty periods not drawn as zero, always with a data table available.
- Schema change → edit `src/db/schema.ts` → `npm run db:generate` → review SQL →
  `npm run db:migrate`. If you add a table, add it to the RLS list in a migration.

## Running & testing

```bash
npm run dev                 # localhost:3000 (uses .env.local)
npm test                    # unit tests
npm run build && npm run test:e2e   # browser tests on :3100 against TEST_DATABASE_URL
```
Don't run `next dev` and `next build` at the same time (they share `.next`).
When you add a feature, add an e2e test for the main path and for access control.

## Not built yet (see docs/SETUP-CHECKLIST.md)
Spotify/ads API integrations, scheduled reminder emails (needs a cron route),
Mollie provider, analytics cookies (would need a consent banner).
