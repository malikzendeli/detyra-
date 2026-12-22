# Tezga

An online shop in Albanian, Macedonian and English for small sellers in Kosovo and North Macedonia. Cash on delivery only.

## Rule #1

**Read `docs/` before you change anything.** `docs/rules-and-flows.md` is the source of truth for behaviour, `docs/flow-1.md`, `docs/flow-2.md` and `docs/flow-3.md` for the flows that are built, `docs/integrations.md` for mail, AI, Telegram and their keys, `docs/brand-book.md` for colours, fonts and tone (`frontend/DESIGN.md` for how the screens use them), and `docs/data-model.md` for the database. If code and docs disagree, fix one of them on purpose and say which.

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
  DESIGN.md PRODUCT.md  the design system ("Concrete and dome") and who the screens are for
  .impeccable/          the redesign brief and design.json (sketches and screenshots stay local)
  src/main.jsx          routes, and which role opens which page
  src/App.jsx           landing page
  src/pages/            one file per screen of flows 1–3, each loaded only when opened (React.lazy)
  src/auth.jsx Only.jsx who is signed in; guard per role
  src/api.js hooks.js   calls to the API, cart, price quote
  src/ui.jsx            shared pieces: shell, seller tab bar, domes, steps, order row, skeletons, error, empty, field, timeline
  src/flow.css          the styles of the screens of flows 1–3
  src/icons.jsx         the app's line icons (no emoji or text glyphs as icons)
  src/image.js          shrinks a photo in the browser before upload
  src/AiTest.jsx        /ai-test: internal model speed + cost test (not a shop feature)
  src/index.css         design tokens (colours, fonts, radii), the shell, buttons, fields, the landing page
  src/lab.css           styles of /ai-test only
backend/
  src/server.js         starts the API on :3001
  src/app.js            Express app; the table of endpoints with their roles
  src/auth.js           sign-up, sign-in, sign-out, requireSession (401), allow(roles) (403)
  src/auth-secret.js    BETTER_AUTH_SECRET: from backend/.env, created there if missing
  src/shops.js          catalogue and price quote for customers
  src/pricing.js        stock, delivery, coupon, closed shop: the price rules
  src/orders.js         place, list, read and confirm orders
  src/order-flow.js     cancel, ship, complete, return; the 24 h reminder and 72 h auto-cancel (flow 2)
  src/seller.js         open a shop, settings, logo, Telegram link, publish (flow 3)
  src/products.js       the shop's products and photos (flow 3)
  src/uploads.js        image uploads: checked, saved in data/uploads/, served at /uploads
  src/mail.js emails.js send email (Resend / SMTP / outbox file) and the email texts
  src/notify.js         who gets which email and Telegram message, after the change is saved
  src/telegram.js       Telegram bot: alerts and linking a shop's chat
  src/ai-describe.js    AI product descriptions for sellers (Claude, streamed)
  src/ai-client.js      the one Anthropic client; tests swap in a fake
  src/paths.js          DATA_DIR, ENV_FILE, APP_URL (tests point them to a temp folder)
  src/errors.js         ApiError and the one error format
  src/seed.js           test users and shops, run by `npm run migrate`
  src/ai-test.js        Claude API calls for /ai-test; key from ANTHROPIC_API_KEY in backend/.env
  src/ai-budget.js      monthly $ limit for /ai-test, kept in data/ai-test.json
  src/ai-rate-limit.js  AI calls per user per hour/day (data/ai-test-calls.json)
  src/ai-cache.js       reuse answers for the same request (data/ai-test-cache.json)
  src/ai-log.js         one line per AI call: user, feature, tokens, cost, time (data/ai-calls.ndjson)
  src/ai-store.js       small JSON files in data/ for the above (not the shop database)
  .env.example          copy to backend/.env (git-ignored); every key is explained in docs/integrations.md
  src/db.js             opens the SQLite file
  src/migrate.js        runs migrations, then checks models match tables
  src/models/           one file per model (fields + links)
  migrations/NNN_*.sql  schema changes, never edit one that has been committed
  test/api.test.js      every endpoint: one test that works, one that refuses (+ a check none is missing)
  test/api/*.js         those tests, one file per flow
  test/helpers.js       start the API, sign in as each role, fake mail/AI/Telegram
  test/env.js           runs the tests on a temporary database, never on data/
  test/flow-1.test.js   the two tests of flow 1
  data/                 tezga.db lives here (git-ignored)
docs/                   business, brand, rules, stack, data model, flows 1–3, integrations
```

## Commands

```bash
npm install        # install front end + back end
npm run migrate    # create/update backend/data/tezga.db, add test users (logins: README.md)
npm run dev        # API on http://localhost:3001, web on http://localhost:5173
npm test           # all back-end tests (node --test). Mail, AI and Telegram are faked: no keys, no network, no cost
npm run build      # production build of the front end (then: npm run preview -w frontend)
```

## Conventions

- The API is closed by default: everything under `/api` after `requireSession` needs a session. A new endpoint goes in the `endpoints` table in `app.js` with its roles, and needs a test that works and one that refuses in `backend/test/api/` (`works()` / `refuses()`); `npm test` fails if any route has none.
- Own data only, checked in the query (`WHERE customer_id = ?`, `shop_id IN (… shop_members …)`). Someone else's id answers 404, like an id that does not exist.
- Business rules live in the back end. 400 = bad field, 401 = signed out, 403 = wrong role, 409 = a rule says no.
- Money is an integer in minor units (1500 = 15.00 €). Dates are ISO 8601 UTC text.
- Customer-facing text has `_sq`, `_mk`, `_en` columns. Albanian is the default.
- Schema change = new file `backend/migrations/00N_name.sql` + update the model in `backend/src/models/` + `docs/data-model.md`. `npm run migrate` must print "models match".
- Keys and passwords only in `backend/.env` (git-ignored), never in code or git. A new one goes in `.env.example` (name only) and `docs/integrations.md`.
- Emails and alerts are sent after the change is saved and can never undo it. In development every email goes to `MAIL_TEST_INBOX`.
- AI only drafts text a person approves; the app must work the same without it. Never let it set prices, stock or orders.
- Front end: pages are lazy, images below the fold `loading="lazy"`, a skeleton shaped like the content while loading, animations short and off under `prefers-reduced-motion`, no sideways scroll at 375 px.
- Copy follows the brand book tone: direct, warm, local, informal *ti*.
- v1 limits are in `docs/rules-and-flows.md` → "What version 1 will NOT do". Don't build those.
