# Deploying Farm Connect

Farm Connect runs on **Vercel** (Next.js hosting) with a **Neon** Postgres database. Both have free plans that are enough for a live demo.

## One-time setup

1. **Vercel:** sign up at vercel.com with your GitHub account (Hobby plan), choose **Add New → Project**, and import `sampath2025/farm-connect`. Keep the detected settings; `vercel.json` sets the build command and the region (Singapore, `sin1`).
2. **Neon:** in the Vercel project, open **Storage → Create Database → Neon** (Marketplace), pick the free plan and the **Singapore** region, and connect it to the project for all environments. This adds `DATABASE_URL` and `DATABASE_URL_UNPOOLED` for you.
3. **Environment variables** (Project → Settings → Environment Variables):

   | Name | Value | Needed |
   | --- | --- | --- |
   | `AUTH_SECRET` | output of `openssl rand -hex 32`, run on your own computer | yes |
   | `NEXT_PUBLIC_DEMO_MODE` | `true` to load demo data and show the demo sign-in buttons | for a public demo |
   | `BETTER_AUTH_URL` | your custom domain, e.g. `https://farmconnect.in` | only with a custom domain |
   | `DATABASE_POOL_MAX` | connections per function (default 3 on Vercel) | no |
   | `RESEND_API_KEY` | an API key from [Resend](https://resend.com) (free plan: 3,000 emails a month) | for password reset and email confirmation |
   | `EMAIL_FROM` | e.g. `FarmConnect <hello@your-domain.com>`, on a domain you verified in Resend | with `RESEND_API_KEY` |

4. **Deploy:** redeploy the project (or push a commit). Every pull request gets its own preview URL; merging to `main` deploys production.

## What a deploy does

`npm run vercel-build` runs `npm run db:deploy` and then `next build`:

- `db:deploy` applies any new migrations in `drizzle/`, using Neon's direct connection (`DATABASE_URL_UNPOOLED`) when it exists.
- With `NEXT_PUBLIC_DEMO_MODE=true` it loads the demo farms, listings and accounts into an empty database. It never touches a database that already has data.
- The app itself uses the pooled `DATABASE_URL`.

Preview and production share one database unless you give Preview its own `DATABASE_URL` (Neon can create a branch per preview).

## Checking a deploy

- `GET /api/health` returns `{"status":"ok","database":"ok"}` when the app can reach the database, and 503 otherwise. Point an uptime monitor at it.
- Sign in with a demo account (password `farmconnect-demo`) when demo mode is on.

## Troubleshooting

- **Build fails with "DATABASE_URL is not set":** the Neon database isn't connected to this project or environment. Connect it in Storage and redeploy.
- **Reset emails never arrive:** check `RESEND_API_KEY` is set and `EMAIL_FROM` is on a domain verified in Resend. Resend's own `onboarding@resend.dev` sender only delivers to the Resend account's owner. The Vercel function logs show `[email] Resend refused …` with the status when Resend says no.
- **Sign-in fails in production:** check that `AUTH_SECRET` is set for that environment. On a custom domain, set `BETTER_AUTH_URL` to it.
