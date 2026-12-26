# SliceCraft 🍕

slice-craft-2rzf-cbqwy6nei-rakshitpatil2005-cryptos-projects.vercel.app

Try it: create an account, or use the Customer demo login.
Payments are in test mode, so no real money is charged.

## How this project was built
- Built with help from an AI coding agent; I set up and deployed it
- Frontend: React, TypeScript, Tailwind
- Backend: Express API on Vercel, PostgreSQL on Neon
- Payments: Razorpay test mode
- Quality: GitHub Actions with API, database and browser tests
- Problems solved: failed CI run, API crash on Vercel, cart drawer
  blocking checkout
**Craft your slice.** A production-shaped pizza ordering app: build half-and-half pizzas, watch a 3D pizza
follow your cursor, pay with a real payment gateway integration (Razorpay test mode), track the order live
while the kitchen and the rider work it, and manage the whole store from an admin console.

Every price, discount, tax and loyalty point is calculated **on the server**. The browser never decides what
something costs, and the four roles (customer / kitchen / rider / admin) are enforced by the API, not by
hidden buttons.

```
React 18 · Vite · TypeScript · Tailwind · Framer Motion · GSAP · React Three Fiber
Zustand · TanStack Query · React Hook Form · Zod · Recharts
Node · Express · PostgreSQL (Neon) · JWT in HttpOnly cookies · Razorpay test mode
Vitest · Playwright · GitHub Actions · installable PWA
```

---

## Table of contents

1. [What works](#what-works)
2. [Screens](#screens)
3. [Architecture](#architecture)
4. [Database](#database)
5. [Run it locally](#run-it-locally)
6. [Demo logins](#demo-logins)
7. [Environment variables](#environment-variables)
8. [Deploy: Neon → Razorpay → Vercel (click by click)](#deploy-neon--razorpay--vercel-click-by-click)
9. [API reference](#api-reference)
10. [Tests and what has been verified](#tests-and-what-has-been-verified)
11. [Project layout](#project-layout)
12. [Limitations and honest notes](#limitations-and-honest-notes)

---

## What works

### Customer journey (end to end, verified against the live API)

| Step | Detail |
| --- | --- |
| **Browse** | Server-side search, category / diet filters, sort & price ceiling, pagination, rating badges, stock counts |
| **Customise** | Size (S/M/L), crust, up to 5 toppings, per-pizza note, **half-and-half** (two bases averaged on the server) |
| **Cart** | Zustand store persisted to `localStorage`; identical configurations merge, quantities clamp at 20; fly-to-cart animation and a pulsing cart badge |
| **Auth** | Signup / login with React Hook Form + Zod, bcrypt-hashed passwords, JWT in an `HttpOnly` `SameSite=Lax` cookie, rate-limited |
| **Address** | Name, phone, house, street, area, city, pincode, landmark — validated client *and* server side, multiple saved addresses |
| **Fulfilment** | Delivery or pickup; pickup hides delivery fees and the rider leg entirely |
| **Time slot** | 30-minute slots generated from a 45-minute prep lead time, bookable-looking slots only, server re-validates the chosen slot |
| **Coupons** | Percent / flat with minimum subtotal, discount cap, usage limits and expiry — all evaluated server-side |
| **Loyalty** | Earn 1 point per ₹10 on delivery; redeem up to 30% of the bill at ₹1 per point, with a real ledger |
| **Payment** | Razorpay test mode (UPI / card / netbanking) **or** cash on delivery. With no keys configured, an explicitly labelled simulator lets you replay success / failure — never a fake "paid" |
| **Confirmation** | Order code, confetti, animated tracker, delivery PIN, share sheet, printable GST invoice (`window.print()` → PDF) |
| **Tracking** | Live view polling every 5s: status timeline, ETA, rider name, 4-digit delivery PIN, and a "final status" state after delivery |
| **History & reorder** | Order list with filters, cancel before preparation, rate a delivered order, one-tap reorder that rebuilds the cart |
| **Extras** | Favourites with a heart-burst animation, recommendations from your own order history, installable PWA, dark/light theme, `prefers-reduced-motion` support and a 2D pizza fallback when WebGL is unavailable |

### Staff roles (server-side permission matrix)

| Role | Can do | Cannot do |
| --- | --- | --- |
| **Customer** | Own orders, addresses, favourites, ratings, cancel before preparation | Advance an order, see another customer's order, touch admin routes |
| **Kitchen** | `PLACED → CONFIRMED → PREPARING → READY`, complete *pickup* orders | Deliver a delivery order, change prices, see the customer's PIN |
| **Rider** | Claim a `READY` delivery, `OUT_FOR_DELIVERY → DELIVERED` with the customer's PIN | Skip states, deliver with a wrong PIN, see the PIN anywhere in the UI |
| **Admin** | Menu CRUD, stock adjustments with a ledger, coupons, user roles, orders, sales analytics, payments needing attention | Change their own role into a lower one (guarded) |

### Design and motion

Rotating, mouse-following 3D pizza (React Three Fiber, lazily loaded, disabled on small/slow devices and when
`prefers-reduced-motion` is set), card tilt/zoom on hover (tap toggles on phones), toppings dropping onto the
pizza as you add them, item flying to the cart, button ripple, heart burst on favourites, page transitions,
scroll reveals, confetti on confirmation, animated order tracker, skeleton loaders, empty states and error
states with retry on every data screen.

---

## Screens

Real screenshots need a browser, and this repository was finished in a sandbox that had none — so rather than
invent images, here is exactly how to capture them in two minutes:

```bash
npm install && npm run dev      # API on :3001, app on :5173
```

1. **Home** — `http://localhost:5173/` (wait for the 3D pizza to settle) → `docs/screenshots/home.png`
2. **Menu** — `/menu` → `docs/screenshots/menu.png`
3. **Pizza builder** — `/build/margherita-classica` → `docs/screenshots/builder.png`
4. **Checkout** — add a pizza, go to `/checkout`, log in as the demo customer → `docs/screenshots/checkout.png`
5. **Confirmation + invoice** — place a COD order → `docs/screenshots/confirmation.png`
6. **Live tracking** — `/track` → `docs/screenshots/tracking.png`
7. **Kitchen board** — log in as `kitchen@slicecraft.dev` → `/kitchen` → `docs/screenshots/kitchen.png`
8. **Admin** — log in as `admin@slicecraft.dev` → `/admin` → `docs/screenshots/admin.png`

Then reference the files here, e.g. `![Home](docs/screenshots/home.png)`.

---

## Architecture

![Architecture](docs/architecture.svg)

* **One deployment.** `server/vercel.ts` is bundled to `api/index.js` (CommonJS) as a Vercel Node function; the same app runs on
  plain Node via `server/index.ts` for local development. Vite builds the SPA into `dist/`.
* **Same-origin API.** The client calls `/api/...` relatively, so the session cookie is first-party and there
  is no CORS dance in production.
* **Server-authoritative pricing.** `shared/pricing.ts` is imported by both sides: the server prices every
  cart, the client uses it only to show an instant estimate. Anything the client sends as a price is ignored.
* **State machine.** `shared/orderState.ts` decides which transition is legal for which role. Every write
  goes through it, so an out-of-order `READY` from a stale tab is rejected with `409`.
* **Two stores.** `PostgresStore` (Neon, `node-pg`, SQL migrations) and `MemoryStore` (tests, demos, the
  Playwright suite). Both implement the same `Store` interface, so the API behaves identically.

## Database

![Database diagram](docs/database.svg)

Eleven tables, defined by hand-written SQL in `prisma/migrations/` (the repo applies them with
`npm run db:migrate`, which needs no Prisma engine binary):

`users · addresses · menu_items · toppings · coupons · orders · order_items · order_events · payments · favorites · loyalty_ledger · stock_ledger`

Design notes:

* Stock is decremented **inside the order transaction**; a failed payment or a cancellation restores it.
* `payments` records every attempt, so a retried payment produces a new row but never a second order, and a
  replayed webhook is a no-op (`unique success per order`).
* `orders.idempotency_key` makes `POST /orders` safe against double-taps and network retries.
* `order_events` is the append-only timeline behind the tracker.

---

## Run it locally

Prerequisites: **Node 20+**. A database is optional — the in-memory store auto-seeds.

```bash
git clone https://github.com/rakshitpatil2005-crypto/SliceCraft.git
cd SliceCraft
npm install
cp .env.example .env        # optional for the demo, required for Postgres/Razorpay
npm run dev                 # API :3001 + Vite :5173
```

Open <http://localhost:5173>. Without `DATABASE_URL` the API starts on the in-memory store, seeds 22 menu
items, 15 toppings, 5 coupons and 5 demo accounts, and switches payments to the labelled simulator.

With Postgres (local or Neon):

```bash
# .env → DATABASE_URL="postgresql://..."
npm run db:migrate          # apply prisma/migrations (idempotent)
npm run db:seed             # catalogue + demo accounts
npm run dev
```

Useful scripts:

| Script | What it does |
| --- | --- |
| `npm run dev` | API + Vite together |
| `npm run build` | typecheck → client bundle + service worker → `api/index.js` (production mode is pinned, so a stray `NODE_ENV` cannot leak dev-only code) |
| `npm run build:api` | Rebuilds the Vercel function (`server/vercel.ts` → `api/index.js`, CommonJS, committed) |
| `npm run check:api` | Fails if the committed `api/index.js` drifted from its source (CI runs this) |
| `npm run smoke:api` | Serves `api/index.js` with plain Node and checks health → menu → signup → sign-in → order |
| `npm start` | API only (no hot reload) |
| `npm test` | 109 unit / API / component tests |
| `npm run test:pg` | PostgreSQL integration suite (PGlite over TCP, or `TEST_DATABASE_URL`) |
| `npm run test:e2e` | 14 Playwright journeys (needs `npx playwright install chromium`) |
| `npm run db:migrate` / `db:seed` / `db:reset` | Schema and demo data (`db:seed` is insert-only) |
| `npm run db:seed -- --force` | Also refreshes seed-owned definitions (catalogue copy/prices, coupon rules, seeded password hashes) |
| `npm run check:bundle` | Scans `dist/` for private demo passwords (needs a build first) |
| `npm run icons` | Regenerates menu illustrations, favicon and PWA icons |

## Seeding and restarts

`SEED_ON_START` runs on every boot, so seeding has to be safe to repeat. It is:

* **Insert-only.** `seed()` inserts what is missing and never updates an existing row. On a Postgres store it is
  `ON CONFLICT DO NOTHING` per table; in the in-memory store an existing email/slug/name/code is skipped.
  Re-running it cannot create duplicates, revert an admin's price or description edit, re-enable a coupon someone
  paused in the studio, or reset stock and availability. Restarts against a store that already has users skip
  seeding entirely.
* **Off by default in production.** `SEED_ON_START` defaults to `true` in development and to `false` in
  production — a production deployment seeds only when you set `SEED_ON_START=true` on purpose.
* **Opt-in refresh only.** `npm run db:seed -- --force` (or `SEED_FORCE=true`) restores the definitions the seed
  owns — catalogue copy and pricing, topping prices, coupon rules, and the seeded accounts' password hashes
  (useful when you rotate `SEED_*_PASSWORD`). Even then it leaves live state alone: stock, availability, loyalty
  points, roles and coupon usage counts.
* **Guarded by tests.** `tests/server/seedIdempotency.test.ts` (memory store) and the last case in
  `tests/server/postgres.test.ts` (real SQL, run against PostgreSQL in CI) edit a price, a stock level, a coupon
  and a password, then seed twice and assert nothing was lost or duplicated.

## Demo logins

Seeded by `npm run db:seed` (or on boot with `SEED_ON_START=true`).

**Only the customer demo login is public.** It is the one account a reviewer needs, and its password is in
`shared/demo.ts`, so it also ships in the bundle.

| Role | Email | Password |
| --- | --- | --- |
| Customer (public) | `customer@slicecraft.dev` | `Slice1234` |

**Staff accounts are not public.** Kitchen, rider and admin passwords must come from the environment:

| Variable | Role | Production |
| --- | --- | --- |
| `SEED_KITCHEN_PASSWORD` | `kitchen@slicecraft.dev` | **required** (≥ 12 chars) |
| `SEED_RIDER_PASSWORD` | `rider@slicecraft.dev` | **required** (≥ 12 chars) |
| `SEED_ADMIN_PASSWORD` | `admin@slicecraft.dev` | **required** (≥ 12 chars) |
| `SEED_CUSTOMER_PASSWORD` | `customer@slicecraft.dev` | optional override |
| `SEED_CUSTOMER2_PASSWORD` | `priya@slicecraft.dev` | optional; otherwise a random unusable password |

Behaviour, all enforced in `server/seedCredentials.ts` and covered by tests:

* With `NODE_ENV=production` and any of the three staff variables missing, seeding **refuses to run** (the CLI
  exits 1 and `npm start` exits 1 on the failed bootstrap) instead of falling back to `Kitchen1234`/`Admin1234`.
  The error names every missing variable.
* Any staff password equal to a public demo password, or shorter than 12 characters, is rejected.
* Development keeps the documented defaults so `npm run dev`, the tests and the Playwright suite need no setup.
* The client only renders one-tap **staff** buttons in development: they come from
  `src/lib/devStaffLogins.ts` via a dynamic `import()` guarded by `import.meta.env.DEV`, so a production build
  contains no staff password. `npm run check:bundle` (run by CI right after `npm run build`) greps `dist/` and
  fails the build if one ever appears; the public customer password is the only one allowed to ship.

---

## Environment variables

Every variable the app reads (copy `.env.example`):

| Variable | Required | Example / notes |
| --- | --- | --- |
| `DATABASE_URL` | Production | Neon **pooled** connection string, ends `?sslmode=require` |
| `JWT_SECRET` | Production | `openssl rand -hex 32` — rotating it signs everyone out |
| `NODE_ENV` | No | Leave unset on Vercel (functions already run in production mode); set it locally to test production behaviour |
| `PORT` | No | `3001` locally; Vercel ignores it |
| `DATA_STORE` | No | `postgres` \| `memory`. Defaults to `postgres` when `DATABASE_URL` is set |
| `SEED_ON_START` | No | Seeds catalogue + demo users when the store is empty. Defaults to `false` in production (opt-in with `SEED_ON_START=true`), `true` in development |
| `SEED_CUSTOMER_PASSWORD` | No | Overrides the public customer demo password |
| `SEED_CUSTOMER2_PASSWORD` | No | Overrides the second demo customer; otherwise a random unusable password in production |
| `SEED_KITCHEN_PASSWORD` | Production seeding | Private kitchen password, ≥ 12 chars — never the demo value |
| `SEED_RIDER_PASSWORD` | Production seeding | Private rider password, ≥ 12 chars |
| `SEED_ADMIN_PASSWORD` | Production seeding | Private admin password, ≥ 12 chars |
| `SESSION_DAYS` | No | `7` — cookie lifetime |
| `RAZORPAY_KEY_ID` | Payments | `rzp_test_...` — empty ⇒ simulator |
| `RAZORPAY_KEY_SECRET` | Payments | Test secret — empty ⇒ simulator |
| `RAZORPAY_WEBHOOK_SECRET` | Payments | Secret you type into the Razorpay webhook form |
| `FORCE_PAYMENT_SIMULATOR` | No | `true` forces the simulator even when keys exist |
| `CLIENT_ORIGIN` | No | Only needed for cross-origin dev; defaults to allowing localhost |
| `PG_POOL_MAX` | No | `3` — keep low on serverless |
| `LOG_LEVEL` | No | `info` \| `warn` \| `error` \| `silent` |

Never commit `.env`. `.gitignore` already excludes it.

---

## Deploy: Neon → Razorpay → Vercel (click by click)

### 1. Neon (PostgreSQL)

1. <https://neon.tech> → **Sign up** (GitHub login is fine) → **Create project**.
2. Name: `slicecraft` · Region: the one closest to your users (e.g. `AWS ap-southeast-1`).
3. In the project, open **Connection details** → toggle **Pooled connection** (important for serverless) →
   copy the string that looks like
   `postgresql://user:pass@ep-xxx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`.
4. Locally, put it in `.env` as `DATABASE_URL`, then:

   ```bash
   npm run db:migrate && npm run db:seed
   ```

   (You can also run these against Neon from your laptop; nothing else is needed to create the schema.)

### 2. Razorpay test mode (optional — without it the simulator is used)

1. <https://dashboard.razorpay.com> → **Sign up** → make sure the dashboard is in **Test Mode** (toggle top-right).
2. **Account & Settings → API Keys → Generate Test Key** → copy **Key ID** (`rzp_test_...`) and **Key Secret**.
3. **Account & Settings → Webhooks → Add New Webhook**
   * URL: `https://YOUR-APP.vercel.app/api/payments/webhook`
   * Secret: any long random string (this becomes `RAZORPAY_WEBHOOK_SECRET`)
   * Active events: `payment.captured`, `payment.failed`, `order.paid`
4. Test cards / UPI: card `4111 1111 1111 1111`, any future expiry, CVV `123`, OTP `1234`; UPI `success@razorpay`.
5. **Test-mode keys never move money.** Live keys (`rzp_live_...`) are a separate step you do not want in a demo.

### 3. Vercel

1. <https://vercel.com/new> → **Import Git Repository** → pick your `SliceCraft` fork.
2. Framework preset: **Vite** (detected). Build command `npm run build`, output `dist` — already in `vercel.json`.
3. **Environment Variables** (Production *and* Preview) — add exactly these:

   | Key | Value |
   | --- | --- |
   | `DATABASE_URL` | the Neon pooled string |
   | `JWT_SECRET` | `openssl rand -hex 32` output |
   | ~~`NODE_ENV`~~ | **do not set it** — Vercel already runs functions with `NODE_ENV=production`, and setting it as a build variable makes `npm install` skip devDependencies (that is what produced `tsc: command not found`) |
   | `DATA_STORE` | `postgres` |
   | `SEED_ON_START` | `true` for the first deploy, then `false` (it is opt-in in production) |
   | `SEED_KITCHEN_PASSWORD` | a private password of 12+ characters (required while seeding) |
   | `SEED_RIDER_PASSWORD` | a private password of 12+ characters (required while seeding) |
   | `SEED_ADMIN_PASSWORD` | a private password of 12+ characters (required while seeding) |
   | `RAZORPAY_KEY_ID` | `rzp_test_...` (or leave empty for the simulator) |
   | `RAZORPAY_KEY_SECRET` | test secret (or empty) |
   | `RAZORPAY_WEBHOOK_SECRET` | the webhook secret from step 2 |
   | `SESSION_DAYS` | `7` |
   | `PG_POOL_MAX` | `3` |

4. **Deploy**. First build takes ~1 minute.
5. Open `https://YOUR-APP.vercel.app/api/health` — you should see
   `{"ok":true,...,"store":"postgres","paymentsMode":"simulator"|"razorpay"}`.
6. Point the Razorpay webhook at the production URL from step 2.3.
7. Cookies are `Secure` in production, so **use the `https://` URL**, not a custom HTTP domain.

> The API runs as a Vercel Node function (`api/index.js`, built from `server/vercel.ts` by `npm run build`) with `maxDuration: 30`. Cold starts reconnect to
> Neon on demand; there is no build-time database access, so the build never fails because Neon is asleep.

---

## API reference

Base path `/api`. Sessions are cookie-based; privileged routes return `403` for the wrong role.
All errors share the shape `{ "error": { "code": "...", "message": "...", "details"?: [...] } }`.

### Auth — `/api/auth`

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/register` | `{ name, email, phone?, password }` → sets cookie |
| POST | `/login` | rate-limited (12 / 5 min / IP) |
| POST | `/logout` | clears the cookie |
| GET | `/me` | `{ user }` or `{ user: null }` |
| GET | `/me/loyalty` | points balance + ledger entries |

### Catalogue — `/api`

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/menu` | `search, category, diet, sort, maxPrice, page, pageSize` |
| GET | `/menu/recommended` | from your own order history |
| GET | `/menu/:slug` | item + related |
| GET | `/toppings` | 15 toppings with stock |
| GET | `/reviews` | recent public ratings |
| GET | `/slots` | next two days of 30-minute slots with availability |

### Profile — `/api`

| Method | Path | Notes |
| --- | --- | --- |
| GET/POST | `/addresses` | list / create (max 5) |
| DELETE | `/addresses/:id` | |
| GET | `/favorites` | |
| POST/DELETE | `/favorites/:menuItemId` | |

### Orders — `/api`

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/orders/quote` | authoritative totals + `couponError` |
| POST | `/orders` | `Idempotency-Key` header honoured; reserves stock |
| GET | `/orders` | `?status=` filter |
| GET | `/orders/code/:code` | public-ish lookup for a signed-in user |
| GET | `/orders/:id` | owner, staff or admin |
| GET | `/orders/:id/track` | adds `live`, `polledAt` |
| POST | `/orders/:id/cancel` | only before `PREPARING`; restocks + refunds points |
| POST | `/orders/:id/rating` | delivered orders only, `{ stars, comment }` |
| POST | `/orders/:id/reorder` | returns a cart-shaped payload |

### Payments — `/api`

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/payments/config` | `{ mode: 'razorpay' \| 'simulator', keyId }` |
| POST | `/payments/intent` | creates/reuses the gateway order |
| POST | `/payments/verify` | HMAC-SHA256 check of `order|payment|signature` |
| POST | `/payments/simulate` | **403** when real keys are configured; `402` on a simulated failure |
| POST | `/payments/webhook` | raw-body signature check, idempotent |

### Staff — `/api/staff`

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/orders?scope=kitchen\|rider\|all` | the PIN is never serialised to riders |
| GET | `/orders/:id` | |
| POST | `/orders/:id/status` | kitchen transitions (pickup completion allowed) |
| POST | `/orders/:id/claim` | rider takes a `READY` order |
| POST | `/orders/:id/deliver` | `{ pin }` → `DELIVERED`, credits loyalty once |

### Admin — `/api/admin`

`GET /stats` · `GET/POST /menu` · `PATCH|DELETE /menu/:id` · `GET /toppings` · `PATCH /toppings/:id` ·
`POST /stock` · `GET /stock/ledger` · `GET/POST /coupons` · `PATCH /coupons/:code` ·
`POST /coupons/:code/duplicate` · `GET /orders` · `GET /orders/:id` · `GET /users` ·
`PATCH /users/:id/role` · `GET /payments/attention`

---

## Troubleshooting the deployment

**`Warning: Failed to load the ES module: /var/task/api/index.js` … `process exited with exit status: 1`**

This package is CommonJS (`"type": "commonjs"`) and the function Vercel runs is the **committed CommonJS file**
`api/index.js`, built from `server/vercel.ts` by `scripts/build-api.mjs`. Vercel only ever finds plain CJS there, so
Node cannot mistake it for an ES module.

Why it is committed rather than generated during the build: Vercel looks for the function file **in the repository**.
A first attempt that generated `api/index.js` only during `npm run build` failed the deployment, because nothing in
`api/` existed when the project was analysed.

```bash
npm run build:api    # rebuild api/index.js after changing server/vercel.ts (or any server code)
npm run check:api    # what CI does: fails if the committed artifact is stale
npm run smoke:api    # loads it with plain Node and runs a visitor journey
```

Then redeploy with **Settings → General → Build & Development Settings → Build Command** left empty (it comes from
`vercel.json`). `npm test` runs the same check on every push (`tests/deploy/apiFunction.test.ts`), so this cannot
regress silently.

**`api/index.js` looks like generated code and I do not want it in git**

It is, and it has to be: it is the file Vercel executes. `npm run check:api` fails CI when it drifts from
`server/vercel.ts`, and it is regenerated deterministically (same input → same bytes) by `npm run build`.

**`sh: 1: tsc: command not found` during the Vercel build**

Something is installing with `NODE_ENV=production`, which makes npm skip devDependencies. Two guards are in place:
`vercel.json` installs with `npm install --include=dev`, and `typescript` is a regular dependency. Also **remove
`NODE_ENV` from your Vercel environment variables** — Vercel already runs functions in production mode, and setting
it as a *build* variable is what triggers the skip. `npm run typecheck` now resolves the compiler from `node_modules`
and prints this exact advice if it is missing.

**The site shows `Unexpected token '<' … is not valid JSON`**

That is the client receiving HTML (an error page) where it expected JSON — i.e. the function crashed. The client now
shows a friendly message instead ("Something went wrong on our side…"), and `server/vercel.ts` answers a booting or
misconfigured function with a JSON `503` you can read: check `https://YOUR-APP.vercel.app/api/health`, then the
function logs for `DATABASE_URL` / `JWT_SECRET` / `SEED_*_PASSWORD`.

**The cart drawer covers the checkout page**

Fixed: the drawer is a portal on `<body>`, and it used to be closed while the lazy checkout route was
suspending. The exiting overlay outlived the Suspense swap, leaving a full-screen blurred `z-[95]` layer that
swallowed clicks on the address form. The layout now owns the Suspense boundary (so navigation never unmounts
the drawer), the drawer unmounts itself within 220 ms of closing no matter what the animation does, and any
route change closes it. `tests/client/cartDrawer.test.tsx` guards all three.

**A fresh visitor cannot order**

The menu comes from the database. On a brand-new Neon branch either run `SEED_ON_START=true` for the first deploy
(or `npm run db:seed` against Neon) and then set it back to `false`; `GET /api/menu` returning `"items": []` means
the store was never seeded.

**Every `/api/*` request answers `503 SERVER_NOT_READY` in production**

That is deliberate. The in-memory store is process-local: it is empty on every cold start and two lambda instances
never see the same users, so a production deploy that silently used it would show an empty menu and lose sessions
mid-checkout. `bootstrapStore()` therefore refuses to boot in production without `DATABASE_URL`, and
`server/vercel.ts` turns the failure into JSON that the client renders as "The SliceCraft kitchen is starting up…".
Fix: set `DATABASE_URL` (and `JWT_SECRET`), seed once, redeploy. `DATA_STORE=memory` opts out explicitly — fine for a
throwaway demo deployment, never for the real one.

## Tests and what has been verified

```text
npm test             →  150 passed  (17 files; 4 Postgres cases skipped by design)
npm run test:pg      →  4 passed    (incl. re-seed idempotency against real SQL)
npm run typecheck    →  clean (client, server, shared, tests, and the Playwright specs)
npm run build        →  clean production build + service worker
npm run check:bundle →  no private demo password in dist/
npm run test:e2e     →  14 passed   (10 journeys on desktop Chrome + 4 role logins)
```

| Suite | File | Covers |
| --- | --- | --- |
| Pricing | `tests/shared/pricing.test.ts` | size/crust/topping maths, half-and-half averaging, coupon caps, GST, free-delivery threshold, loyalty redemption caps, paise conversion |
| Rules | `tests/shared/rules.test.ts` | slot lead time, cancellation window, the full permission matrix and progress steps |
| Auth | `tests/server/auth.test.ts` | cookie session, validation errors, duplicate email, wrong password, logout, rate limiting, loyalty endpoint |
| API flow | `tests/server/flow.test.ts` | 35 cases: catalogue pagination/filters, quote, idempotent order creation, stock rollback, coupons + points, simulator + retry + duplicate payment, kitchen → rider → PIN delivery, cancellation, ratings, favourites, reorder, addresses and the admin surface with its permission denials |
| Components | `tests/client/render.test.tsx` | MenuCard, Login validation and server errors, demo logins, NotFound, Track |
| Screens | `tests/client/pages.test.tsx` | renders all 12 screens against the real DTO contract (type-checked fixtures) inside jsdom |
| Stores | `tests/client/stores.test.ts` | cart merge/clamp/payload, UI theme + cart pulse, toasts |
| Overlays | `tests/client/cartDrawer.test.tsx` | the cart drawer leaves no overlay, blur or scroll lock behind when it navigates to checkout, closes on any route change, and never covers the address form |
| Motion guards | `tests/client/motion.test.tsx` | confetti no-ops without a 2D canvas (regression test for a CI-only uncaught timer error) instead of throwing, and still fires when a context exists |
| Boot | `tests/server/bootstrap.test.ts` | production refuses to start on an unseeded process-local store, `DATA_STORE=memory` still opts in, development falls back and seeds |
| Seeding | `tests/server/seedIdempotency.test.ts` | re-seeding never duplicates rows, keeps admin edits (price, availability, stock, coupon pause, roles, loyalty) and only rotates password hashes with `force` |
| Credentials | `tests/server/seedCredentials.test.ts` | development defaults, production staff passwords from the environment, refusal when one is missing (naming every variable), rejection of public/short passwords, random unusable password for the second demo customer |
| CI contract | `tests/ci/workflow.test.ts` | the Playwright step is `continue-on-error` **and** a later step re-fails the job; annotations/artifacts run with `if: always()`; the bundle scan runs after the build |
| Demo logins | `tests/client/demoLogins.test.tsx` | the customer one-tap login is always present with its public credentials; staff one-tap buttons only load in development |
| API client | `tests/client/api.test.ts` | a crashed function (HTML 500), a 503 while booting, an HTML body with a 200 and an offline network all become friendly messages — never a raw JSON parse error |
| Deployment | `tests/deploy/apiFunction.test.ts` | asserts the committed `api/index.js` matches its source (`--check`), is CommonJS (no `import`/`export` left), loads it with plain Node and serves a full visitor journey: health → menu → reviews → signup → sign in → address → order |
| Postgres | `tests/server/postgres.test.ts` | applies `prisma/migrations` to a real server, seeds, runs a full order → payment → kitchen → rider → delivery, asserts the payments table stays at one row for an idempotent replay, checks cancellation restores stock, and re-seeds twice to prove no row is duplicated or reverted |

`npm run test:pg` needs no database: it boots **PGlite** (PostgreSQL compiled to WASM) behind a TCP socket and
talks to it with the same `pg` driver used in production. Point `TEST_DATABASE_URL` at a scratch Postgres to
run it against a real server instead (CI does exactly that with a `postgres:16` service).

**Verified by hand in this repository** (server + Vite proxy running, scripted HTTP session):

* quote → order → payment intent → simulated capture → kitchen `CONFIRMED/PREPARING/READY` → rider claim →
  wrong PIN rejected (`422`) → correct PIN `DELIVERED` → rating accepted → loyalty credited.
* a duplicate `Idempotency-Key` returns the existing order (`200`, `reused: true`) instead of a new one.
* a real PostgreSQL 16.2 instance accepted the migrations, the seed and the same flow (see `test:pg`).
* the production build serves `/`, `/menu`, `/images/*.svg`, `/icons/*.png` and proxies `/api/health`.
* the deployed artifact, loaded by plain Node from `api/index.js` (the same file Vercel runs): `/api/health`,
  `/api/menu`, `/api/reviews`, `/api/auth/me`, register → sign in → address → slot → order all answered, and the
  Playwright suite adds a browser test where a brand-new visitor signs up and places a cash-on-delivery order.
* a production-mode API (`NODE_ENV=production`, `SEED_ON_START=true`) with private staff passwords in the
  environment: `kitchen@slicecraft.dev`/`Kitchen1234` and `admin@slicecraft.dev`/`Admin1234` return **401**, the
  env passwords return **200**, and `customer@slicecraft.dev`/`Slice1234` still works (the public demo login).

**End-to-end suite (executed in CI):**

* `e2e/` holds 10 desktop-Chrome journeys plus a 4-test setup project. The setup logs each demo role in once
  through `POST /api/auth/login` and writes the session cookie to `e2e/.auth/<role>.json` (gitignored), so specs
  that are not about signing in never touch the login form — and the 12-attempts-per-5-minutes auth limit is
  never at risk. One signed-out spec still drives the form itself.
* Covered: menu search and builder repricing, cash-on-delivery ordering with the printable invoice, the
  simulator payment dialog plus order history and live tracking, coupon redemption, customer role guards on
  `/kitchen`, `/rider` and `/admin`, cart persistence across a reload, and the kitchen → rider → 4-digit-PIN
  delivery flow, ending with the admin console pausing a coupon. The rider spec also asserts the delivery PIN is
  never rendered in the rider UI.
* Latest CI run: `14 passed, 0 failed` on the `desktop-chrome` project. The `mobile-chrome` project exists in
  `playwright.config.ts` but is not wired into CI.

**Not verified here (no browser in the sandbox):**

* Nothing has been checked on a physical phone, Safari or a real Lighthouse run. The 3D hero, gestures and
  Service Worker installation were reviewed in code only.
* No screenshot in this README is hand-captured, because there was no browser to capture with.
* No live deployment exists yet — the Vercel steps above are the recipe, not a link.

---

## Project layout

```
api/index.js             committed CommonJS build artifact: the function Vercel runs
server/vercel.ts         the function source it is bundled from
server/
  app.ts                 middleware, routers, error handling
  env.ts                 typed, validated environment
  routes/                auth, menu, profile, orders, payments, staff, admin
  services/              pricing, orders, payments (Razorpay), loyalty, auth
  store/                 Store interface + PostgresStore + MemoryStore + seed
shared/                  pricing, order state machine, slots, validation, types, DTOs, demo logins
src/
  pages/                 Home, Menu, PizzaBuilder, Checkout, Confirmation, Track, Orders, Favorites,
                         Login, Signup, Kitchen, Rider, Admin, NotFound
  components/            layout, menu, cart, checkout, order, pizza (2D + 3D), motion, ui primitives
  store/                 cart, ui, toast (Zustand)
  lib/                   api client, query hooks, formatting
prisma/migrations/       hand-written SQL applied by scripts/migrate.ts
scripts/migrate.ts       migration runner (no Prisma engine needed)
scripts/build-api.mjs    bundles server/vercel.ts into api/index.js as CommonJS
scripts/smoke-api.mjs    loads that bundle with plain Node and runs a visitor journey
scripts/typecheck.mjs    runs the local tsc (typescript is a dependency, not a devDependency)
scripts/generate-art.ts  generates menu illustrations, favicon and PWA icons (pure Node + zlib)
tests/                   unit, API, component and Postgres suites
e2e/                     Playwright journeys
docs/                    architecture + database diagrams
```

---

## Limitations and honest notes

* **Prisma is not used as an ORM.** It is present for schema/migration tooling, but the Prisma engine cannot be
  downloaded in some sandboxes, so the runtime uses `pg` with hand-written SQL in `prisma/migrations/`. That is
  a deliberate trade-off, documented in `scripts/migrate.ts`.
* **Payments are test mode only.** No live Razorpay keys, no refunds API: a failed payment is retried, not
  refunded. With no keys, the simulator is clearly labelled and cannot be reached once real keys exist.
* **The store is single-outlet.** No multi-branch inventory, no delivery-radius polygons — pincode is validated
  for shape, not serviceability.
* **Loyalty is simple.** 1 point per ₹10, redeemable up to 30% of the bill; no tiers or expiry.
* **Rate limiting is in-process.** On Vercel each warm instance keeps its own counters; move to Upstash/Redis
  for strict global limits.
* **Stock is not a full inventory system.** It is decremented per menu item and per topping inside the order
  transaction, which is enough for a demo but does not model suppliers or wastage.
* **Only the customer demo login is public.** It is documented above, it is the single one-tap button a
  production build renders, and its password is the only demo password in `dist/`. Staff accounts are seeded
  from `SEED_KITCHEN_PASSWORD` / `SEED_RIDER_PASSWORD` / `SEED_ADMIN_PASSWORD` (production refuses to seed
  without them), and the one-tap staff buttons exist only in development. Two caveats remain: the customer
  account still holds demo order history, and `SEED_*` values live in the hosting provider's env store — rotate
  them there and re-run `npm run db:seed -- --force` to apply a new hash.
* **Seeding is insert-only, not a migration tool.** Running `db:seed` never rewrites your data, but it also will
  not delete anything you remove from `server/seedData.ts`; `db:seed -- --force` refreshes definitions, and
  `npm run db:reset` is the destructive option.
* **The CI gate was verified against GitHub, not simulated.** Run
  [51930323844](https://github.com/rakshitpatil2005-crypto/SliceCraft/actions/runs/51930323844) shows the
  `verify` job green and `Playwright end-to-end` red with the gate step's "Process completed with exit code 1":
  `continue-on-error` on the Playwright step only buys the reporting steps a chance to run.
  `tests/ci/workflow.test.ts` now fails if that gate step is ever removed or reordered.
