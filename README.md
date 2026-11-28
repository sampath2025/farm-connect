# FarmConnect

A farm-to-table marketplace that connects farmers with restaurants and households. Farmers list their harvest and set a base price, restaurants order in bulk, households order for home delivery in a chosen slot, and a delivery partner layer handles logistics and adds a transparent margin.

> **Status:** Phase 1 in progress. A Postgres data layer with orders, stock, delivery zones and slots is in place and the restaurant marketplace reads from it. Sign-in and the other dashboards are next. See the roadmap below.

## Features today

| Area | Route | What it does |
| --- | --- | --- |
| Landing | `/` | Product overview and calls to action |
| Demo login | `/login` | Pick a role to open its dashboard (no real sign-in) |
| Farmer | `/farmer` | Inventory of the farmer's listings and seasonal tips |
| Restaurant | `/restaurant` | Live marketplace from the database with add-to-cart |
| Delivery partner | `/broker` | Orders, restaurant partners and route overview |
| Vertical farming | `/vertical-farming` | Educational page on vertical farming |

## Tech stack

- [Next.js 16](https://nextjs.org) (App Router, Turbopack) and React 19
- TypeScript
- Tailwind CSS 4 with shadcn-style UI primitives (`class-variance-authority`, Radix Slot)
- `lucide-react` icons and `sonner` toasts
- Postgres with [Drizzle ORM](https://orm.drizzle.team); [PGlite](https://pglite.dev) runs it in-process for local development and tests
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

Copy `.env.example` to `.env.local` for local settings. Never commit real secrets.

## Project structure

```
src/
  app/
    (dashboard)/     role dashboards: farmer, restaurant, broker, vertical-farming
    login/           demo role picker
    page.tsx         landing page
  components/        shared components and ui/ primitives
  db/                schema, database client and seed data
  server/            orders, listings and delivery logic (server only)
  contexts/          cart and listings state (localStorage-backed)
  lib/               pricing, mock data and utilities
  types/             domain types: User, Product, Listing, Order
```

## Roadmap

1. **Phase 0, cleanup:** remove starter-template leftovers, real README.
2. **Phase 1, real backend:** Postgres data model for restaurants and home delivery (done), authentication with roles, server actions, tests and CI.
3. **Phase 2, AI features:** Claude-powered listing generation, price suggestions, demand forecasting and buyer-farmer matching.
4. **Phase 3, scale and polish:** payments, observability, performance and accessibility.
