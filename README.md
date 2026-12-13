# FarmConnect

A farm-to-table marketplace that connects farmers with restaurants and households. Farmers list their harvest and set a base price, restaurants order in bulk, households order for home delivery in a chosen slot, and a delivery partner layer handles logistics and adds a transparent margin.

> **Status:** Phase 1 in progress. Every screen now runs on the database: farmers list produce, restaurants order in bulk, households order for home delivery in a slot, and the delivery partner moves orders to delivered. Sign-in with roles guards each dashboard. AI features come next. See the roadmap below.

## Features today

| Area | Route | What it does |
| --- | --- | --- |
| Landing | `/` | Product overview and calls to action |
| Sign in | `/login`, `/forgot-password`, `/reset-password` | One-tap demo accounts on top; below them, real sign-in and sign-up with an email and a 4-digit PIN as a farmer, restaurant or home delivery customer. Five wrong PINs lock that email for 15 minutes; a forgotten PIN or email is recovered by an emailed link, found from the email or the mobile number given at checkout, and new accounts get an email confirmation link |
| Farmer | `/farmer` | Set up a farm, publish and edit listings, see orders and earnings |
| Restaurant | `/restaurant`, `/restaurant/checkout`, `/restaurant/orders` | Bulk marketplace with minimum orders, checkout and order tracking |
| Home delivery | `/shop`, `/shop/checkout`, `/shop/orders` | Household marketplace, delivery address and slot, zone delivery fee, order tracking and cancel |
| Delivery partner | `/broker` | Open orders board: confirm, dispatch, deliver or cancel |
| Vertical farming | `/vertical-farming` | Educational page on vertical farming |

## Tech stack

- [Next.js 16](https://nextjs.org) (App Router, Turbopack) and React 19
- TypeScript
- Tailwind CSS 4 with shadcn-style UI primitives (`class-variance-authority`, Radix Slot)
- `lucide-react` icons and `sonner` toasts
- Postgres with [Drizzle ORM](https://orm.drizzle.team); [PGlite](https://pglite.dev) runs it in-process for local development and tests
- [Better Auth](https://www.better-auth.com) for email sign-in, sessions and roles
- `zod` validation and `vitest` tests

## Getting started

Requires Node.js 22 or later.

```bash
npm install
npm run db:migrate   # creates the local database in .data/pglite
npm run db:seed      # adds demo farms, restaurants, listings and delivery slots
npm run dev
```

No database server is needed locally. Set `DATABASE_URL` to use a real Postgres instead.

Every demo account signs in with the password `farmconnect-demo`, and the sign-in page has buttons that fill them in:

| Role | Email |
| --- | --- |
| Farmer | `kisan@example.com`, `harvest@example.com` |
| Restaurant | `chef@example.com`, `curry@example.com`, `tandoor@example.com` |
| Delivery partner | `broker@example.com` |
| Home delivery customer | `priya@example.com`, `arjun@example.com` |

Dashboards check the signed-in role on the server: a farmer who opens `/broker` is sent back to `/farmer`. Anyone can sign up as a farmer, restaurant or customer; delivery partner and admin accounts can't be self-assigned.

If you set up the database before sign-in existed, run `npm run db:reset && npm run db:seed` once.

Then open http://localhost:3000.

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Type-check with `tsc` |
| `npm test` | Run the test suite |
| `npm run db:generate` | Generate a migration after editing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Add demo data (skipped if data exists) |
| `npm run db:reset` | Delete the local database (run `npm run db:seed` after) |

Copy `.env.example` to `.env.local` for local settings. Never commit real secrets. Local development needs none of them. A production server must set `AUTH_SECRET` (for example `openssl rand -hex 32`) and `BETTER_AUTH_URL`.

## Deploying

The app deploys to Vercel with a Neon Postgres database, both on free plans. Setup takes about ten minutes; see [docs/deploy.md](docs/deploy.md). `GET /api/health` reports whether the deployed app can reach its database. PIN reset and email confirmation emails go out through [Resend](https://resend.com) once `RESEND_API_KEY` and `EMAIL_FROM` are set; see `.env.example`.

The Android app for Google Play wraps the live site as a Trusted Web Activity; see [docs/android-play-store.md](docs/android-play-store.md).

## Project structure

```
src/
  app/
    (dashboard)/     role dashboards: farmer, restaurant, broker, vertical-farming
    api/auth/        Better Auth endpoints
    login/           sign-in and sign-up
    page.tsx         landing page
  components/        shared components and ui/ primitives
  db/                schema, database client and seed data
  server/            auth, sessions, orders, listings and delivery logic (server only)
  contexts/          cart (kept in the browser; the server prices every order)
  lib/               pricing, mock data and utilities
  types/             domain types: User, Product, Listing, Order
```

## Roadmap

1. **Phase 0, cleanup:** remove starter-template leftovers, real README.
2. **Phase 1, real backend:** Postgres data model for restaurants and home delivery (done), sign-in with roles (done), server actions for every dashboard (done), tests and CI (done).
3. **Phase 2, AI features:** Claude-powered listing generation, price suggestions, demand forecasting and buyer-farmer matching.
4. **Phase 3, scale and polish:** payments, observability, performance and accessibility.
