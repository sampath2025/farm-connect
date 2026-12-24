# Architecture

Farm Connect is one Next.js app (App Router) with a Postgres database. Code is split into four layers, and each layer only calls the one below it.

```
src/app            routes and pages (server components by default)
   │  calls
src/server/actions server actions: auth check, input parsing, run(), revalidate
   │  calls
src/server/*.ts    domain modules: pricing, orders, checkout, credit, payouts, bundles…
   │  calls
src/db             Drizzle schema, client (Postgres or PGlite) and seed
```

`src/lib` holds code that has no server dependencies and is safe in the browser: pricing maths, delivery dates, roles, navigation. `src/components` holds UI, grouped by feature.

## Routes

| Path | Who | Notes |
| --- | --- | --- |
| `/` | everyone | Static landing page. Role cards link to `/login?demo=<role>`. |
| `/login` | everyone | Sign in and sign up. In demo mode the role buttons fill in a demo account. |
| `/farmer` | farmer | Listings, orders to pack, payouts. |
| `/restaurant`, `/restaurant/rice`, `/restaurant/orders` | restaurant | Bulk marketplace, rice bags straight from farms, order history, and any earlier orders still to pay (pay later was retired in Dec 2026). |
| `/shop`, `/shop/rice`, `/shop/orders` | customer | Home delivery, bundles, rice bags, orders. |
| `/shop/orders/[id]`, `/restaurant/orders/[id]` | the buyer | One order's tracking page: its timeline, when it arrives, the delivery code and the items by farm. |
| `/broker` | delivery partner | Open orders, farmer payouts and pay-later collections. |
| `/broker/run` | delivery partner | One day's run: farm pickups first, then drops by delivery window. |
| `/api/auth/*`, `/api/health` | — | Better Auth and a health check for uptime monitors. |

## Access control

Access is checked on the server, twice:

1. Each role's layout (`farmer/layout.tsx` and the others) calls `requireRole()`, which sends signed-out visitors to `/login?next=…` and other roles to their own home. Admins can open every dashboard.
2. Each server action calls `requireRole()` again, because an action can be posted to directly without loading the page.

The shared `(dashboard)/layout.tsx` only reads the session to draw the navigation. It never decides access.

## App shell and navigation

- `src/lib/navigation.ts` is the one list of links per role (`NAV`). The sidebar, the mobile tab bar and the tests all read it, so adding a page means adding one line.
- `(dashboard)/layout.tsx` is a server component. It reads the user with `getCurrentUser()`, so the navigation is in the first HTML response and doesn't flash in after a client-side session fetch.
- `components/app-shell/app-nav.tsx` holds the two client pieces: `SidebarNav` on desktop and `MobileTabBar` on phones. They only need the current path to highlight the active link (`activeHref` picks the most specific match). Icons are imported on the client side because components can't be passed from server to client.

## Server actions

Every action follows the same shape:

```ts
export async function placeOrderAction(input: CheckoutInput) {
    const user = await requireRole(["restaurant", "customer"], "/");   // who is buying
    return run(async () => {
        const order = await placeOrder(db, {                           // domain module
            buyerId: user.id,
            buyerType: user.role === "restaurant" ? "restaurant" : "household",
            items: input.items,
            // …prices, payment method and delivery are decided here, never by the browser
        });
        revalidatePath("/shop", "layout");
        return { orderId: order.id };
    });
}
```

`run()` turns a `DomainError` or a zod error into `{ ok: false, error }` for the UI to show, lets `redirect()` and `notFound()` through, and logs anything unexpected without leaking it to the user.

## Delivery run and handover code

`src/lib/delivery-run.ts` turns one day's orders into a run: each farm's pickup with the quantities to collect across orders, then the drops grouped by window (the restaurants' morning route, then each home slot), what's on board first. It is pure and unit tested; `getDeliveryRun` in `src/server/orders.ts` loads the orders for it.

Every order gets a random 4-digit `delivery_code` when it is placed. Only the buyer's own order list shows it. The delivery partner's views load orders without it, and `advanceOrderAsBroker` only marks an order delivered when the code the buyer read out matches. Orders from before the code existed have none and can be delivered without one.

## Order timeline

Every status change writes a row to `order_event` (status, who made it, when), inside the same transaction as the change, so a refused step such as a wrong delivery code leaves no trace. `placeOrder` writes the first one. Migration `0008` backfills events for older orders from the times already stored on the order and its delivery.

`src/lib/order-timeline.ts` turns an order and its events into what the buyer sees: the steps (placed, confirmed, on the way, delivered, or where a cancelled order stopped) with their times, a one-line headline such as "Arriving tomorrow, 7:00 to 10:00 am", and whether a home order is past its slot. It is pure and unit tested. The tracking page and the order list re-render from the server every 20 to 30 seconds while an order is still moving and the tab is visible (`LiveRefresh`), so the buyer watches it move without reloading. Checkout sends the buyer straight to the new order's tracking page.

`getOrderForBuyer` only returns the signed-in buyer's own order; any other id is a 404.

## Money

All amounts are integer paise. `src/lib/pricing.ts` is the only place that applies the 15% margin, the zone delivery fee and the ₹25 small-cart fee, and it is covered by unit tests. The farmer's base price is stored; buyer prices are always computed.

## Data

- Drizzle schema in `src/db/schema.ts`, migrations in `drizzle/`.
- `DATABASE_URL` set: Postgres (Neon in production). Not set: PGlite in `.data/pglite`, so the app runs locally with no setup.
- `npm run db:seed` loads demo farms, products, bundles, rice bags and the four demo accounts when `NEXT_PUBLIC_DEMO_MODE=true`.

## Tests

`npm test` runs vitest: pricing, delivery dates, navigation and the domain modules against PGlite. CI runs lint, type check, tests and a production build on every pull request.
