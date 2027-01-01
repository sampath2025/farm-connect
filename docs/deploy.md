# Deploying Indur Fresh Farms

Indur Fresh Farms runs on **Vercel** (Next.js hosting) with a **Neon** Postgres database. Both have free plans that are enough for a live demo.

## One-time setup

1. **Vercel:** sign up at vercel.com with your GitHub account (Hobby plan), choose **Add New → Project**, and import `sampath2025/farm-connect`. Keep the detected settings; `vercel.json` sets the build command and the region (Singapore, `sin1`).
2. **Neon:** in the Vercel project, open **Storage → Create Database → Neon** (Marketplace), pick the free plan and the **Singapore** region, and connect it to the project for all environments. This adds `DATABASE_URL` and `DATABASE_URL_UNPOOLED` for you.
3. **Environment variables** (Project → Settings → Environment Variables):

   | Name | Value | Needed |
   | --- | --- | --- |
   | `AUTH_SECRET` | output of `openssl rand -hex 32`, run on your own computer | yes |
   | `NEXT_PUBLIC_DEMO_MODE` | `true` to load the sample accounts and show their sign-in buttons. Google Play's reviewers use them, so keep it on | while the app is on Google Play |
   | `ADMIN_EMAILS` | comma-separated emails of the people who run the app | to approve delivery partners, check reports and answer messages |
   | `BETTER_AUTH_URL` | your custom domain, e.g. `https://indurfreshfarms.com` | only with a custom domain |
   | `DATABASE_POOL_MAX` | connections per function (default 3 on Vercel) | no |
   | `RESEND_API_KEY` | an API key from [Resend](https://resend.com) (free plan: 3,000 emails a month) | for PIN reset and email confirmation |
   | `EMAIL_FROM` | e.g. `Indur Fresh Farms <hello@your-domain.com>`, on a domain you verified in Resend | with `RESEND_API_KEY` |

4. **Deploy:** redeploy the project (or push a commit). Every pull request gets its own preview URL; merging to `main` deploys production.

## What a deploy does

`npm run vercel-build` runs `npm run db:deploy` and then `next build`:

- `db:deploy` applies any new migrations in `drizzle/`, using Neon's direct connection (`DATABASE_URL_UNPOOLED`) when it exists.
- With `NEXT_PUBLIC_DEMO_MODE=true` it loads the sample farms, listings and accounts into an empty database, and tidies them in one that has them: visitors' listings on sample farms are archived, and sample orders left open are closed. Real accounts are never touched.
- Accounts in `ADMIN_EMAILS` become admins.
- The app itself uses the pooled `DATABASE_URL`.

Preview and production share one database unless you give Preview its own `DATABASE_URL` (Neon can create a branch per preview).

## Checking a deploy

- `GET /api/health` returns `{"status":"ok","database":"ok"}` when the app can reach the database, and 503 otherwise. Point an uptime monitor at it.
- Sign in with a sample account (for example `priya@example.com`, PIN `2468`) when sample accounts are on.

## Opening for real orders

Sample accounts and real ones never see each other, so a real buyer's shop stays empty until a real farmer lists something. To open:

1. **Become the admin.** Create your own account in the app, add its email to `ADMIN_EMAILS` in Vercel, and redeploy. **Manage** (`/admin`) then shows in your menu.
2. **Approve a delivery partner.** They sign up as Delivery and tell you about themselves, and you approve them in **Manage**. An admin can also run deliveries. Until one of the two exists, checkout says that deliveries haven't started.
3. **Bring in farmers.** They sign up as Farmer, set up their farm and list a harvest.
4. **Look at Manage every day.** Reports and messages wait there, and nothing is emailed to you.

The terms and privacy pages were drafted from what the app does, not by a lawyer. India's IT and e-commerce rules can ask a marketplace to name a grievance officer and show its legal name and address, so have someone qualified read both pages before you take real orders.

## Troubleshooting

- **Build fails with "DATABASE_URL is not set":** the Neon database isn't connected to this project or environment. Connect it in Storage and redeploy.
- **Someone forgot their PIN and lost their recovery code:** in **Manage**, make a new code for their account and send it to the email on the account, never to another address.
- **Reset emails never arrive** (emails are optional, recovery codes work without them)**:** check `RESEND_API_KEY` is set and `EMAIL_FROM` is on a domain verified in Resend. Resend's own `onboarding@resend.dev` sender only delivers to the Resend account's owner. The Vercel function logs show `[email] Resend refused …` with the status when Resend says no.
- **Sign-in fails in production:** check that `AUTH_SECRET` is set for that environment. On a custom domain, set `BETTER_AUTH_URL` to it.
