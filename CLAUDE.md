# Tezga

An online shop in Albanian, Macedonian and English for small sellers in Kosovo and North Macedonia. Cash on delivery only.

## Rule #1

**Read `docs/` before you change anything.** `docs/rules-and-flows.md` is the source of truth for behaviour, `docs/flow-1.md` for the flow that is built, `docs/brand-book.md` for colours, fonts and tone, and `docs/data-model.md` for the database. If code and docs disagree, fix one of them on purpose and say which.

## Stack

- Front end: React 19 + Vite (JavaScript) + React Router 7, in `frontend/`
- Back end: Node.js (>= 22.16) + Express 5, in `backend/`
- Database: SQLite file `backend/data/tezga.db` via built-in `node:sqlite` (git-ignored)
- Sign-in: Better Auth (email + password), in `backend/src/auth.js`. Never write password code by hand
- Why: `docs/stack.md`

## Folder layout

```
package.json            npm workspaces + scripts that run both apps
frontend/               React + Vite
  src/main.jsx          routes, and which role opens which page
  src/App.jsx           landing page
  src/pages/            one file per screen of flow 1
  src/auth.jsx Only.jsx who is signed in; guard per role
  src/api.js hooks.js   calls to the API, cart, price quote
  src/ui.jsx flow.css   shared pieces (loading, error, empty, field) and their styles
  src/AiTest.jsx        /ai-test: internal model speed + cost test (not a shop feature)
  src/index.css         brand tokens (colours, fonts)
backend/
  src/server.js         starts the API on :3001
  src/app.js            Express app; the table of endpoints with their roles
  src/auth.js           sign-up, sign-in, sign-out, requireSession (401), allow(roles) (403)
  src/auth-secret.js    BETTER_AUTH_SECRET: from backend/.env, created there if missing
  src/shops.js          catalogue and price quote for customers
  src/pricing.js        stock, delivery, coupon, closed shop: the price rules
  src/orders.js         place, list, read and confirm orders
  src/errors.js         ApiError and the one error format
  src/seed.js           test users and shops, run by `npm run migrate`
  src/ai-test.js        Claude API calls for /ai-test; key from ANTHROPIC_API_KEY in backend/.env
  src/ai-budget.js      monthly $ limit for /ai-test, kept in data/ai-test.json
  src/ai-rate-limit.js  AI calls per user per hour/day (data/ai-test-calls.json)
  src/ai-cache.js       reuse answers for the same request (data/ai-test-cache.json)
  src/ai-log.js         one line per AI call: user, feature, tokens, cost, time (data/ai-calls.ndjson)
  src/ai-store.js       small JSON files in data/ for the above (not the shop database)
  .env.example          copy to backend/.env (git-ignored)
  src/db.js             opens the SQLite file
  src/migrate.js        runs migrations, then checks models match tables
  src/models/           one file per model (fields + links)
  migrations/NNN_*.sql  schema changes, never edit one that has been committed
  test/flow-1.test.js   the two tests of flow 1
  data/                 tezga.db lives here (git-ignored)
docs/                   business, brand, rules, stack, data model
```

## Commands

```bash
npm install        # install front end + back end
npm run migrate    # create/update backend/data/tezga.db, add test users (logins: README.md)
npm run dev        # API on http://localhost:3001, web on http://localhost:5173
```

## Conventions

- The API is closed by default: everything under `/api` after `requireSession` needs a session. A new endpoint goes in the `endpoints` table in `app.js` with its roles.
- Own data only, checked in the query (`WHERE customer_id = ?`, `shop_id IN (… shop_members …)`). Someone else's id answers 404, like an id that does not exist.
- Business rules live in the back end. 400 = bad field, 401 = signed out, 403 = wrong role, 409 = a rule says no.
- Money is an integer in minor units (1500 = 15.00 €). Dates are ISO 8601 UTC text.
- Customer-facing text has `_sq`, `_mk`, `_en` columns. Albanian is the default.
- Schema change = new file `backend/migrations/00N_name.sql` + update the model in `backend/src/models/` + `docs/data-model.md`. `npm run migrate` must print "models match".
- Copy follows the brand book tone: direct, warm, local, informal *ti*.
- v1 limits are in `docs/rules-and-flows.md` → "What version 1 will NOT do". Don't build those.
