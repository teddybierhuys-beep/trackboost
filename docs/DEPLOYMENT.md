# Deployment guide (Supabase + Vercel)

This is the recommended, low-maintenance setup. Any Node.js host and any
PostgreSQL 15+ database work too.

## 1. Database on Supabase

1. Create an account at <https://supabase.com> and a **new project** (choose an EU region, e.g. Frankfurt, for GDPR).
2. Open the project → **Connect** (top bar). You'll see several connection strings:
   - **Session pooler** (port **5432**) → use this on your own computer to run migrations.
   - **Transaction pooler** (port **6543**) → use this as `DATABASE_URL` on Vercel. TrackBoost automatically disables prepared statements on port 6543, which that pooler requires.
   Replace `[YOUR-PASSWORD]` with your database password.
3. On your computer, put the *session pooler* string in `.env.local` as `DATABASE_URL`, set `ADMIN_EMAIL` / `ADMIN_PASSWORD`, and run:
   ```bash
   npm run db:setup
   ```
   This creates all tables, enables Row Level Security, seeds the three packages and your admin account.

> **Security note:** TrackBoost does not use Supabase's public API or anon key. RLS
> is enabled on every table with no public policies, so even if someone found your
> project's anon key, they could not read any data through Supabase's REST API.
> Never put the database password or `service_role` key in frontend code.

## 2. Website on Vercel

1. Put the code in a **private** GitHub repository.
2. At <https://vercel.com>, **Add New → Project**, import the repository. Framework: Next.js (detected automatically).
3. Under **Environment Variables**, add (Production):
   | Name | Value |
   |---|---|
   | `DATABASE_URL` | Supabase *transaction pooler* string (port 6543) |
   | `APP_URL` | `https://your-domain.com` (or the `*.vercel.app` URL at first) |
   | `DEMO_MODE` | `false` |
   | `PAYMENT_PROVIDER` | `test` (or `stripe`, see step 4) |
   | `EMAIL_PROVIDER` | `outbox` (or `resend`, see step 3) |
4. **Deploy**. Then open the site, sign in with your admin account and check `/admin`.
5. Add your domain under **Settings → Domains** and update `APP_URL`.

Uploaded artwork and reports are stored in the database, so no separate file
storage is needed. (Limits: 5 MB artwork, 10 MB reports.)

## 3. Emails with Resend

1. Create an account at <https://resend.com>, add your domain and the DNS records it shows; wait until it says *Verified*.
2. Create an API key.
3. In Vercel set `EMAIL_PROVIDER=resend`, `RESEND_API_KEY=re_…`, `EMAIL_FROM=TrackBoost <no-reply@your-domain.com>` and redeploy.
4. Register a test account and check that the verification email arrives. Delivery status is visible in **Admin → Email outbox**.

## 4. Payments with Stripe (TEST mode)

1. Create an account at <https://stripe.com>. Stay in **Test mode** (toggle in the dashboard).
2. **Developers → API keys**: copy the *Secret key* (`sk_test_…`).
3. **Developers → Webhooks → Add endpoint**:
   - URL: `https://your-domain.com/api/webhooks/stripe`
   - Events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`
   - Copy the *Signing secret* (`whsec_…`).
4. In Vercel set `PAYMENT_PROVIDER=stripe`, `STRIPE_SECRET_KEY=sk_test_…`, `STRIPE_WEBHOOK_SECRET=whsec_…`; redeploy.
5. Submit a campaign and pay with test card `4242 4242 4242 4242` (any future date, any CVC). The order turns *Paid* when Stripe's webhook arrives.

**Live payments** stay blocked until you (a) activate your Stripe account, (b)
use live keys, and (c) set `ALLOW_LIVE_PAYMENTS=true`. Don't do (c) before the
legal pages are final.

## 5. After every code change

- Database changes: `npm run db:generate` creates a migration; run `npm run db:migrate` against Supabase (session pooler) **before** deploying the new code.
- Run `npm run test:all` locally before pushing.

## 6. Go-live checklist

- [ ] `DEMO_MODE=false`, no demo data in the production database
- [ ] Strong admin password; additional staff added via Admin → Artists → Role
- [ ] Legal pages completed and reviewed; template notice removed
- [ ] Email domain verified; test emails received
- [ ] Stripe test payment + refund tested end to end
- [ ] Supabase backups enabled (Pro plan has daily backups)
