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
- Open a shop: http://localhost:5173/hap-dyqan (flow 3)
- AI model test (internal): http://localhost:5173/ai-test, signed in as `admin@tezga.test`. Paste your Anthropic API key in the box on the left; it is saved to `backend/.env` (git-ignored) and also turns on the AI product descriptions of flow 3.
- Database: `backend/data/tezga.db` (open it with [DB Browser for SQLite](https://sqlitebrowser.org) or the VS Code "SQLite Viewer" extension to see the tables)

![Landing page](docs/screenshots/landing-page.png)

`npm run migrate` creates the database, adds the test users below and writes a random sign-in secret to `backend/.env` (git-ignored). There is nothing to fill in: without keys, emails are saved as files in `backend/data/outbox/` and the AI box says it is off. To get real emails and the AI, see [Email, AI and Telegram](#email-ai-and-telegram).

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

Shortcut: while the app runs with `npm run dev`, the sign-in page (http://localhost:5173/kycu) lists these test accounts under **Llogaritë e provës**. One click signs you in as that role. The list is not in the public build (`npm run build`).

To try to see someone else's data: `klienti2@tezga.test` already has order 1 (`/porosite/1`), and `pronari2@tezga.test` owns two other shops, `teknika-lumi` (open) and `lumi-sport` (closed). Same password.

Steps, roles, endpoints and rules: [docs/flow-1.md](docs/flow-1.md). Screenshots: [docs/screenshots/flow-1.pdf](docs/screenshots/flow-1.pdf).

## Try flow 2

**After an order is placed, the shop confirms it or cancels it with a reason, hands it to the courier, and marks it completed or returned, while the customer gets an email at every step and can cancel it themselves while it is still new.**

1. As the customer, place an order in `butiku-era` (flow 1). On the order page, **Anuloje porosinë** cancels it while it is new. Place a second one to keep going.
2. Sign in as the owner. The panel shows how many orders wait, a filter per status and the sales of this month. Open the new order: **Konfirmo** → type the courier (and the tracking code if you have one) → **Nise** → **Përfundoje**, or **U kthye** if the customer refused the package. Before it is shipped, **Anuloje porosinë** asks for a reason.
3. As the customer, open **Porositë e mia**: each step has its time, the courier and the code. After confirming, cancelling is only by phone, and the shop's number is shown.
4. Rule 5: a new order gets a reminder to the shop after 24 h and is cancelled after 72 h, checked every 10 minutes while the API runs.

Steps, endpoints and rules: [docs/flow-2.md](docs/flow-2.md).

## Try flow 3

**A seller creates an account, picks the shop's name and address, confirms their email, sets the logo, delivery prices, first products (with an AI-drafted description they check) and Telegram alerts, publishes the shop, and gets ready-made text to share it on Instagram and WhatsApp.**

1. Sign out and tap **Hap dyqanin** on the landing page (http://localhost:5173/hap-dyqan). Make an account with any email.
2. Name the shop: the address is checked while you type. Pick the country (prices in € or den) and the shop's phone.
3. Confirm the email: open the "Konfirmo email-in" email and click the button. Without email set up, open the newest file in `backend/data/outbox/` in your browser instead.
4. The wizard: logo → delivery prices → first product (photo, price, stock; write a few notes and tap **Shkruaje me AI**) → Telegram (skip it if no bot is set) → **Publiko**.
5. **Ndaje** gives the shop's link and the text for the Instagram bio and the WhatsApp status. Open the link signed in as a customer and order.

One account is one role: after opening a shop, the account sees the panel. Steps, endpoints and rules: [docs/flow-3.md](docs/flow-3.md).

## Email, AI and Telegram

Keys go in `backend/.env` (git-ignored). Copy the names from [backend/.env.example](backend/.env.example). What each one does, and what users see without it: [docs/integrations.md](docs/integrations.md).

- **Email (Resend):** make a free account at [resend.com](https://resend.com), create an API key, and set `RESEND_API_KEY=…` and `MAIL_TEST_INBOX=` the email of your Resend account. While developing, **every** email goes to that inbox, never to the real person. Restart `npm run dev`; the API prints `mail: resend → test inbox …`. Any SMTP service works too: `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`.
- **AI (Claude):** `ANTHROPIC_API_KEY`, from the [Claude Console](https://platform.claude.com/settings/keys) or pasted on `/ai-test`. The default model is Claude Opus 5.5; `AI_MODEL` changes it. A monthly $ limit, set on `/ai-test`, stops it before it costs more.
- **Telegram (optional):** a bot from [@BotFather](https://t.me/BotFather), its token as `TELEGRAM_BOT_TOKEN`. Without it, shops get their alerts by email.

## Tests

```bash
npm test
```

This runs every back-end test (`node --test`) on a temporary database, never on `backend/data/`. Each endpoint has a test that works and one that refuses: signed out, wrong role, someone else's data, or a broken rule. One more test fails if any endpoint has no test. Mail, the AI and Telegram are fakes, so it needs no keys, no network and costs nothing.

## Fast on a phone

Every page is loaded only when it is opened. Photos lower on the page load when you scroll to them, a grey skeleton in the shape of the content shows while data loads, and animations are short and turned off when the phone asks for less motion. No sideways scroll at 375 px, on a tablet or on a laptop. Lighthouse (phone, production build, after the December redesign): Performance **94–97** and Accessibility **100** on the landing page, sign-in, shop sign-up, the shop, the panel and an order. To measure it yourself, keep `npm run dev` running, then run `npm run build` and `npm run preview -w frontend`, and run Lighthouse on http://localhost:4173.

To start again with fresh data, stop the app, delete `backend/data/tezga.db*` and run `npm run migrate`.

## Docs (read these before building)

| File | What's inside |
|---|---|
| [docs/business.md](docs/business.md) | Problem, big picture, market & competitors, business model & price (parts 1–4) |
| [docs/brand-book.md](docs/brand-book.md) | Name, tagline, logo, colours, fonts, tone of voice. Logo files in [docs/brand/](docs/brand/) |
| [docs/rules-and-flows.md](docs/rules-and-flows.md) | Roles, main flows, business rules, what v1 will NOT do (part 6) |
| [docs/flow-1.md](docs/flow-1.md) | The first flow we built: steps, screens, endpoints, roles, rules |
| [docs/flow-2.md](docs/flow-2.md) | Flow 2: the shop takes the order to the end (confirm, ship, complete, cancel, return) |
| [docs/flow-3.md](docs/flow-3.md) | Flow 3: a seller opens a shop (account, email, wizard, AI descriptions, publish, share) |
| [docs/integrations.md](docs/integrations.md) | Email, AI and Telegram: what each is for, where its key goes, what users see when it is down |
| [docs/stack.md](docs/stack.md) | Technologies and why |
| [docs/data-model.md](docs/data-model.md) | Tables, fields, links, with the diagram |
| [CLAUDE.md](CLAUDE.md) | Stack, folder layout, commands, rules for Claude Code |

Status: weekend 4: flows 2 and 3, real email, AI product descriptions, a test for every endpoint, and a fast front end. Before that (weekend 3): sign-up, sign-in, roles and flow 1.
