# FarmConnect

A farm-to-table marketplace that connects farmers, restaurants and delivery partners. Farmers list their harvest and set a base price, restaurants browse and order, and a broker layer handles logistics and adds a transparent margin.

> **Status:** front-end prototype. Data comes from `src/lib/mock-data.ts` and is kept in the browser's `localStorage`. There is no backend, database or authentication yet. See the roadmap below.

## Features today

| Area | Route | What it does |
| --- | --- | --- |
| Landing | `/` | Product overview and calls to action |
| Demo login | `/login` | Pick a role to open its dashboard (no real sign-in) |
| Farmer | `/farmer` | Inventory of the farmer's listings and seasonal tips |
| Restaurant | `/restaurant` | Marketplace of listings with add-to-cart |
| Delivery partner | `/broker` | Orders, restaurant partners and route overview |
| Vertical farming | `/vertical-farming` | Educational page on vertical farming |

## Tech stack

- [Next.js 16](https://nextjs.org) (App Router, Turbopack) and React 19
- TypeScript
- Tailwind CSS 4 with shadcn-style UI primitives (`class-variance-authority`, Radix Slot)
- `lucide-react` icons and `sonner` toasts

## Getting started

Requires Node.js 20 or later.

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |

Copy `.env.example` to `.env.local` for local settings. Never commit real secrets.

## Project structure

```
src/
  app/
    (dashboard)/     role dashboards: farmer, restaurant, broker, vertical-farming
    login/           demo role picker
    page.tsx         landing page
  components/        shared components and ui/ primitives
  contexts/          cart and listings state (localStorage-backed)
  lib/               mock data and utilities
  types/             domain types: User, Product, Listing, Order
```

## Roadmap

1. **Phase 0, cleanup:** remove starter-template leftovers, real README.
2. **Phase 1, real backend:** Postgres database, authentication with roles, server actions, tests and CI.
3. **Phase 2, AI features:** Claude-powered listing generation, price suggestions, demand forecasting and buyer-farmer matching.
4. **Phase 3, scale and polish:** payments, observability, performance and accessibility.
