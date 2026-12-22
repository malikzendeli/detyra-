# Flow 3: A seller opens their shop

**In one sentence:** a seller creates an account, picks the shop's name and address, confirms their email, sets the logo, delivery prices, first products (with an AI-drafted description they check) and Telegram alerts, publishes the shop, and gets ready-made text to share it on Instagram and WhatsApp.

This is *Flow 1: Seller signs up and opens a shop* in [rules-and-flows.md](rules-and-flows.md), rules 10, 11, 14 and 16 (only the address part), plus the AI feature described in [integrations.md](integrations.md). Until now owners came only from the seed data.

## Order of work

1. **Email verification.** Better Auth sends the link (`sendVerificationEmail`), `GET /api/auth/verify-email` opens it, `/email-konfirmuar` says if it worked.
2. **Back end.** Create a draft shop, settings, delivery prices, logo and photos, products, Telegram link, publish.
3. **AI.** `POST /api/my-shops/:slug/products/describe`: Claude drafts the description in sq/mk/en, word by word. The seller corrects and approves it. Without AI the form still works.
4. **Front end.** `/hap-dyqan`, the 5-step wizard `/paneli/:slug/nisja`, `/paneli/:slug/produktet`, `/paneli/:slug/ndaj`.
5. **Tests** for every endpoint.

## Roles

| Role | In this flow |
|---|---|
| **visitor** | Step 1: creates the account |
| **customer** | Step 2: a signed-in account with no shop creates one and **becomes its owner** at that moment (the role is worked out from `shop_members` on every request) |
| **owner** | Steps 3–8, only in their own shop: settings, logo, delivery, Telegram, publish |
| **staff** | Only the products of the shop they work in (step 5). Not settings, not publish (rules-and-flows: staff "cannot: settings") |
| **admin** | Nothing |

One account is one role. A customer who opens a shop sees the panel from then on, not "My orders"; to shop somewhere as a customer they use another email. This keeps the role model of flow 1.

## Steps

| # | Who | What happens | Screen | Endpoint | Rules |
|---|---|---|---|---|---|
| 1 | visitor | Taps **Hap dyqanin** on the landing page. Types name, email, password. Gets the email "Konfirmo email-in" | `/hap-dyqan` | `POST /api/auth/sign-up/email` | Roles |
| 2 | customer → owner | Types the shop name, picks the address `emri.tezga.shop` (checked while typing), the country and the shop phone. The shop is saved as **draft**; the currency comes from the country (€ for Kosovo, den for North Macedonia) | `/hap-dyqan` | `GET /api/shop-address/:slug`, `POST /api/my-shops` | 10, 14 |
| 3 | owner | Opens the link in the email. Can send it again from the wizard | email → `/email-konfirmuar` | `GET /api/auth/verify-email`, `POST /api/me/verify-email` | |
| 4 | owner | Wizard step 1–2: uploads the logo (optional), types the delivery price for each city (the big cities are suggested; one left without a price uses the "other cities" price), the "other cities" price and the free-delivery threshold | `/paneli/:slug/nisja` | `GET /api/my-shops/:slug`, `POST /api/my-shops/:slug/logo`, `PUT /api/my-shops/:slug` | 8, 10 |
| 5 | owner, staff | Wizard step 3: adds products: photo, name, price, stock. Writes a few notes and taps **Shkruaje me AI**: the description appears word by word in sq/mk/en, numbers not in the notes are marked, and nothing is saved until the seller taps **Prano** and then **Ruaje**. The same form is at `/paneli/:slug/produktet` | `/paneli/:slug/nisja`, `/paneli/:slug/produktet` | `GET/POST /api/my-shops/:slug/products`, `PATCH …/products/:id`, `POST …/products/:id/photo`, `POST …/products/describe` | 3, AI rules |
| 6 | owner | Wizard step 4: links Telegram: opens `t.me/<bot>?start=<code>`, taps Start, comes back and taps **Kontrollo**. Can skip it | `/paneli/:slug/nisja` | `POST /api/my-shops/:slug/telegram`, `POST /api/my-shops/:slug/telegram/check` | |
| 7 | owner | Wizard step 5: taps **Publiko**. The shop becomes `trial` and the 14-day free trial starts | `/paneli/:slug/nisja` | `POST /api/my-shops/:slug/publish` | 11 |
| 8 | owner | Sees the "share your shop" screen: the link and ready text for the Instagram bio and the WhatsApp status, with a copy button. **End of the flow** | `/paneli/:slug/ndaj` | `GET /api/my-shops/:slug` | |

## Endpoints

| Endpoint | Role | Success | Refuses |
|---|---|---|---|
| `GET /api/auth/verify-email?token=` | public (the token is the proof) | 302 to `/email-konfirmuar` | 302 to `/email-konfirmuar?error=…` with a wrong or old token |
| `POST /api/me/verify-email` | any signed-in user | 200, the email is sent again | 409 already confirmed, 429 more than once a minute |
| `GET /api/shop-address/:slug` | customer | 200 `{ available, reason }` | 403 owner, staff, admin |
| `POST /api/my-shops` | customer | 201 draft shop, caller is its owner | 400 bad field, 409 address taken, 403 owner (already has a shop) |
| `GET /api/my-shops/:slug` | owner | 200 settings, cities, checklist | 403 staff, 404 someone else's shop |
| `PUT /api/my-shops/:slug` | owner | 200 | 400 bad price or city, 403 staff, 404 |
| `POST /api/my-shops/:slug/logo` | owner | 200 `logo_url` | 400 not JPEG/PNG/WebP, 413 over 2 MB, 403, 404 |
| `GET /api/my-shops/:slug/products` | owner, staff | 200 all products, also inactive | 403 customer, 404 |
| `POST /api/my-shops/:slug/products` | owner, staff | 201 | 400 no name / bad price or stock, 404 |
| `PATCH /api/my-shops/:slug/products/:id` | owner, staff | 200 | 400, 404 product of another shop |
| `POST /api/my-shops/:slug/products/:id/photo` | owner, staff | 200 | 400 not an image, 404 |
| `POST /api/my-shops/:slug/products/describe` | owner, staff | 200, NDJSON stream | 400 no notes, 429 AI limit, 503 AI off or over budget |
| `POST /api/my-shops/:slug/telegram` | owner | 200 `{ url }` | 503 Telegram not set on this server, 403, 404 |
| `POST /api/my-shops/:slug/telegram/check` | owner | 200 linked | 409 the Start message has not arrived yet, 404 |
| `POST /api/my-shops/:slug/publish` | owner | 200, status `trial` | 409 email not confirmed / no product in stock / already published, 403, 404 |

`/uploads/*` is outside `/api`, public and read-only: logos and product photos are part of the public catalogue.

## Business rules in this flow

| Rule | How it is enforced |
|---|---|
| **Address (14)** | 3–30 letters `a-z 0-9 -`, not starting or ending with `-`, not a reserved word (`www`, `api`, `admin`, `paneli`, …), unique. Checked in the back end and by `CHECK`/`UNIQUE` in the database. Changing it later is not in this flow |
| **Currency (10)** | Comes from the country when the shop is created and is never sent by the browser |
| **Not published before the email is confirmed** (flow step 4) | `publish` reads `users.email_verified` of the caller: 409 `EMAIL_NOT_VERIFIED`. Everything else works before |
| **A shop needs something to sell** | `publish` needs at least one active product with stock > 0: 409 `NO_PRODUCTS` |
| **Trial (11)** | `publish` sets `status = 'trial'`, `published_at = now`, `trial_ends_at = now + 14 days`, only `WHERE status = 'draft'` |
| **Draft shops are invisible** | `GET /api/shops/:slug` answers 404 for a draft (flow 1, unchanged) |
| **Own shop only** | Every `/api/my-shops/:slug` query has `shop_members.user_id = <me>` (and `role = 'owner'` for owner-only routes) in it. Another shop's address answers 404 |
| **Photos** | Only JPEG, PNG or WebP, checked by the first bytes of the file, not by the name; at most 2 MB. Saved under a random name in `backend/data/uploads/` (git-ignored). The browser makes them smaller (max 1200 px, WebP) before sending |
| **AI never decides money** | Price and stock come only from the form. The AI drafts text only, and a person approves it (rules-and-flows → AI rules) |

## Not in this flow

Changing the address after 30 days, inviting staff, billing, the 18+ screen (rule 16), product variants in the form (the form makes one variant; seeded products keep theirs and their stock can be edited), categories in the form, the language switch for customers, Telegram unlinking.
