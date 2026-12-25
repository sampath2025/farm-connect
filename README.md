# Indur Fresh Farms

Called FarmConnect until December 2026. The repository, the web address, the Android package name and the storage
keys keep the old name. The name people see lives in `src/lib/brand.ts`.

A farm-to-table marketplace that connects farmers with restaurants and households. Farmers list their harvest and set a base price, restaurants order in bulk, households order for home delivery in a chosen slot, and a delivery partner layer handles logistics and adds a transparent margin.

> **Status:** live at https://farm-connect-alpha.vercel.app and in closed testing on Google Play. Farmers list produce, homes and restaurants order, delivery partners deliver, and an admin approves partners and checks reports. See the roadmap below.

## Features today

| Area | Route | What it does |
| --- | --- | --- |
| Landing | `/` | What the app is, for signed-out visitors. Signed-in people go straight to their own home |
| Sign in | `/login`, `/welcome`, `/forgot-password` | Email and a 4-digit PIN. New accounts agree to the terms and get a recovery code, which sets a new PIN without any email. Five wrong PINs lock that email for 15 minutes. One tap opens a sample account |
| Home delivery | `/shop`, `/shop/checkout`, `/shop/orders` | Shop, ready-made boxes, delivery address and slot, order tracking and cancel |
| Restaurant | `/restaurant`, `/restaurant/checkout`, `/restaurant/orders` | The same shop in bulk, on the next morning's route |
| Farmer | `/farmer` | Set up a farm, list and edit produce, see what to pick and what is owed |
| Delivery partner | `/broker`, `/broker/run` | Open orders and the day's run. Only approved partners get in |
| Manage | `/admin` | Reports, delivery partners, messages and recovery codes, for the emails in `ADMIN_EMAILS` |
| Account | `/account` | PIN, recovery code, blocked farms, delete account |
| Help | `/help`, `/contact`, `/terms`, `/privacy`, `/delete-account` | Open to everyone, signed in or not |

Sample accounts and real accounts share the code and the database, and never see each other's farms, orders or people.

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
npm run db:seed      # adds sample farms, restaurants, listings and delivery slots
npm run dev
```

No database server is needed locally. Set `DATABASE_URL` to use a real Postgres instead.

Every sample account signs in with the PIN `2468`, and the sign-in page has a button for each kind:

| Role | Email |
| --- | --- |
| Farmer | `kisan@example.com`, `harvest@example.com` |
| Restaurant | `chef@example.com`, `curry@example.com`, `tandoor@example.com` |
| Delivery partner | `broker@example.com` |
| Home delivery customer | `priya@example.com`, `arjun@example.com` |

Dashboards check the signed-in role on the server: a farmer who opens `/broker` is sent back to `/farmer`. Anyone can sign up as a farmer, restaurant, customer or delivery partner. A delivery partner sees nothing until an admin approves them, and nobody can make themselves an admin.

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
| `npm run test:e2e` | Walk every role through a running production build on this computer (see `scripts/e2e.mjs`) |
| `npm run play:check` | Check the app's wording and the store listing against Google Play's rules |
| `npm run db:generate` | Generate a migration after editing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Add demo data (skipped if data exists) |
| `npm run db:reset` | Delete the local database (run `npm run db:seed` after) |

Copy `.env.example` to `.env.local` for local settings. Never commit real secrets. Local development needs none of them. A production server must set `AUTH_SECRET` (for example `openssl rand -hex 32`) and `BETTER_AUTH_URL`.

## Deploying

The app deploys to Vercel with a Neon Postgres database, both on free plans. Setup takes about ten minutes; see [docs/deploy.md](docs/deploy.md). `GET /api/health` reports whether the deployed app can reach its database. Emails are optional: they go out through [Resend](https://resend.com) once `RESEND_API_KEY` and `EMAIL_FROM` are set; see `.env.example`.

The Android app for Google Play wraps the live site as a Trusted Web Activity; see [docs/android-play-store.md](docs/android-play-store.md).

## Project structure

```
src/
  app/
    (dashboard)/     role homes: shop, restaurant, farmer, broker, admin, account
    api/auth/        Better Auth endpoints
    login/           sign-in and sign-up
    page.tsx         landing page
  components/        shared components and ui/ primitives
  db/                schema, database client and seed data
  server/            auth, sessions, orders, listings and delivery logic (server only)
  contexts/          cart (kept in the browser; the server prices every order)
  lib/               pricing, rules and utilities
  types/             domain types: User, Product, Listing, Order
```

## Roadmap

1. **Phase 0, cleanup:** remove starter-template leftovers, real README.
2. **Phase 1, real backend:** Postgres data model for restaurants and home delivery (done), sign-in with roles (done), server actions for every dashboard (done), tests and CI (done).
3. **Phase 2, AI features:** Claude-powered listing generation, price suggestions, demand forecasting and buyer-farmer matching.
4. **Phase 3, scale and polish:** payments, observability, performance and accessibility.
