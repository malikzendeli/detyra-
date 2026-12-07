<p align="center"><img src="docs/brand/logo-light.svg" alt="Tezga" width="320"></p>

# Tezga

**Tezga gives a small shop its own online store in Albanian, Macedonian and English in one day. Customers order with cash on delivery, and every order arrives on the owner's phone instead of getting lost in DMs.**

## Start it (Node.js 22.16+)

```bash
npm install
npm run migrate
npm run dev
```

- Landing page: http://localhost:5173
- API health: http://localhost:3001/health → `{"status":"ok","database":"ok","tables":16}`
- AI model test (internal): http://localhost:5173/ai-test, signed in as `admin@tezga.test`. Paste your Anthropic API key in the box on the left; it is saved to `backend/.env` (git-ignored).
- Database: `backend/data/tezga.db` (open it with [DB Browser for SQLite](https://sqlitebrowser.org) or the VS Code "SQLite Viewer" extension to see the tables)

![Landing page](docs/screenshots/landing-page.png)

`npm run migrate` creates the database, adds the test users below and writes a random sign-in secret to `backend/.env` (git-ignored). There is nothing to fill in.

## Try flow 1

**A signed-in customer picks products in a shop and places a cash-on-delivery order; the shop's owner sees it and confirms it.**

1. Open http://localhost:5173/d/butiku-era. You are sent to sign-in: choose **Regjistrohu** and create a new account (or use the customer below).
2. Add something to the cart (**Shto në shportë**), open **Shporta**, try the coupon `ERA10` (from 20 €), then **Vazhdo te adresa**.
3. Fill in a phone such as `+383 44 123 456`, a city and an address. Check the total and press **Porosit**. The order is saved and gets a number.
4. Sign out (**Dil**), sign in as the owner, open the order and press **Konfirmo**. The order is now confirmed, and the customer sees it too.

| Role | Email | Password | Opens |
|---|---|---|---|
| Customer | `klienti@tezga.test` | `tezga-prova-1` | http://localhost:5173/d/butiku-era |
| Owner (Butiku Era) | `pronari@tezga.test` | `tezga-prova-1` | http://localhost:5173/paneli |
| Staff (Butiku Era) | `stafi@tezga.test` | `tezga-prova-1` | http://localhost:5173/paneli |
| Tezga admin | `admin@tezga.test` | `tezga-prova-1` | http://localhost:5173/ai-test |

To try to see someone else's data: `klienti2@tezga.test` already has order 1 (`/porosite/1`), and `pronari2@tezga.test` owns two other shops, `teknika-lumi` (open) and `lumi-sport` (closed). Same password.

Steps, roles, endpoints and rules: [docs/flow-1.md](docs/flow-1.md). Screenshots: [docs/screenshots/flow-1.pdf](docs/screenshots/flow-1.pdf).

**Tests:** `npm test` runs two, on a temporary database: a customer cannot order more than the stock, and a signed-out request is refused on every endpoint.

To start again with fresh data, stop the app, delete `backend/data/tezga.db*` and run `npm run migrate`.

## Docs (read these before building)

| File | What's inside |
|---|---|
| [docs/business.md](docs/business.md) | Problem, big picture, market & competitors, business model & price (parts 1–4) |
| [docs/brand-book.md](docs/brand-book.md) | Name, tagline, logo, colours, fonts, tone of voice. Logo files in [docs/brand/](docs/brand/) |
| [docs/rules-and-flows.md](docs/rules-and-flows.md) | Roles, main flows, business rules, what v1 will NOT do (part 6) |
| [docs/flow-1.md](docs/flow-1.md) | The first flow we built: steps, screens, endpoints, roles, rules |
| [docs/stack.md](docs/stack.md) | Technologies and why |
| [docs/data-model.md](docs/data-model.md) | Tables, fields, links, with the diagram |
| [CLAUDE.md](CLAUDE.md) | Stack, folder layout, commands, rules for Claude Code |

Status: weekend 3: sign-up, sign-in, roles and the first flow (order → confirm). The other flows come next.
