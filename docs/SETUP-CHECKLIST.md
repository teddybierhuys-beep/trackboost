# What still requires external accounts, credentials or manual work

Everything below is *prepared in the code*; it only needs your accounts or
decisions. Nothing here has been activated on your behalf.

## Required before going live

| # | Item | Why | Where it goes |
|---|---|---|---|
| 1 | **Supabase account + project** (free tier is fine to start) | Hosts the PostgreSQL database | `DATABASE_URL` |
| 2 | **Vercel account** (or any Node.js host) | Hosts the website | Import the repository, set environment variables |
| 3 | **A domain name** (e.g. trackboost.com) | Website address and sending emails | Vercel domain settings, `APP_URL` |
| 4 | **Resend account** + verify your domain (DNS records) | Actually deliver emails. Until then emails only appear in Admin → Email outbox | `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO` (where curator replies go) |
| 5 | **Stripe account** — TEST keys first | Real checkout page (in test mode) | `PAYMENT_PROVIDER=stripe`, `STRIPE_SECRET_KEY=sk_test_…`, `STRIPE_WEBHOOK_SECRET` |
| 6 | **Company details** | Legal name, address, KvK and VAT numbers | `src/app/(site)/privacy`, `terms` pages |
| 7 | **Legal review** of Privacy policy and Terms | The texts are templates | Same pages; remove the yellow "template text" notice in `src/components/site/legal.tsx` afterwards |
| 8 | **Admin password** | Your own strong password | `ADMIN_EMAIL`, `ADMIN_PASSWORD`, then `npm run db:seed` |

## Only with your explicit approval

| Item | Note |
|---|---|
| **Live payments** | Requires Stripe account activation (business verification), live keys (`sk_live_…`) **and** `ALLOW_LIVE_PAYMENTS=true`. The app refuses live keys otherwise. |

## Optional / future

| Item | Status |
|---|---|
| Spotify integration | Not built. Spotify's public Web API does not give stream/listener statistics for artists; those are only in Spotify for Artists. The dashboard says so instead of showing numbers. Profile visits can be entered manually when verified. |
| Meta / TikTok Ads API import | Not built. Metrics are entered by staff with a source label (source type `ad_platform`, `manual` or `integration` already exists). |
| Campaign reminder / scheduled emails | The email module is ready; needs a scheduler (e.g. Vercel Cron) calling a new route. |
| Analytics cookies | None used. If added, replace the cookie notice with a real consent banner first. |
| Mollie instead of Stripe | Payment code is behind one module (`src/lib/payments`); a Mollie provider can be added next to Stripe. |

## Curator email follow-up (delivery + replies)
- Resend → Webhooks → Add endpoint `https://trackboost.nl/api/webhooks/resend`, events
  `email.delivered`, `email.delivery_delayed`, `email.bounced`, `email.complained`.
  Copy the signing secret (whsec_…) into Render → Environment as `RESEND_WEBHOOK_SECRET`.
- Render → Environment: `IMAP_PASSWORD` = password of the info@trackboost.nl mailbox (TransIP).
  Optional: `IMAP_USER` (defaults to EMAIL_REPLY_TO), `IMAP_HOST` (imap.transip.email), `IMAP_PORT` (993).
  The mailbox is read every 15 minutes, read-only (nothing is marked read, moved or deleted).
  Replies are linked to the curator's latest pitch; "stop"/"unsubscribe"/"afmelden" opts the curator out.
