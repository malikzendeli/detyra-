# Tezga: Integrations

Every outside service Tezga talks to, what it is for, and where its key is set. **No key is ever in git:** they live in `backend/.env`, which is git-ignored. [`backend/.env.example`](../backend/.env.example) lists the names with empty values. Copy it to `backend/.env` and fill in what you need.

Everything is optional except the sign-in secret, and `npm run migrate` creates that one. Without the other keys the app still works: emails are saved as files, alerts go by email only, and sellers write product descriptions themselves.

| Integration | What it is for | Key (in `backend/.env`) | Without it |
|---|---|---|---|
| **Email: [Resend](https://resend.com)** (or any SMTP service) | Confirm-your-email link, order emails to customers, new-order emails to shops | `RESEND_API_KEY`, or `SMTP_HOST` `SMTP_PORT` `SMTP_USER` `SMTP_PASS` | Emails are saved as `.html` files in `backend/data/outbox/` |
| **AI: [Claude API](https://platform.claude.com) by Anthropic** | Drafts a product description in Albanian, Macedonian and English (flow 3) | `ANTHROPIC_API_KEY` | The AI box says so; the seller writes the description |
| **Telegram Bot API** | Instant alert to the shop owner's phone for each new order | `TELEGRAM_BOT_TOKEN` (+ optional `TELEGRAM_BOT_USERNAME`) | Shops get the same alerts by email |
| **Better Auth** (a library, not a service) | Signs the session cookies | `BETTER_AUTH_SECRET` | Created by `npm run migrate` if missing |

Photos (logos, products) are **not** an outside service: they are saved in `backend/data/uploads/` (git-ignored) and served at `/uploads/…`.

The **tests use none of these.** Mail goes to a list in memory, and Claude and Telegram are replaced by fakes (`backend/test/helpers.js`). `npm test` needs no key, no network and costs nothing.

## Email

**Code:** [`mail.js`](../backend/src/mail.js) sends, [`emails.js`](../backend/src/emails.js) has the texts (Albanian, brand-book voice, HTML in the brand colours plus a plain-text copy), [`notify.js`](../backend/src/notify.js) decides who gets what.

**Which service.** `RESEND_API_KEY` set → Resend, over its HTTP API. `SMTP_HOST` set → any SMTP service (Brevo, Mailtrap, Gmail app password, …). Neither → the email is written to `backend/data/outbox/` as a file you can open in the browser. `MAIL_TRANSPORT=resend|smtp|outbox` picks one by hand. `MAIL_FROM` is the sender (default `Tezga <onboarding@resend.dev>`).

**While developing, nothing goes to real people.** If `NODE_ENV` is not `production`, every email goes to `MAIL_TEST_INBOX` instead of the real address. The subject starts with `[test → real@address]`, and the first line says who it was for. If `MAIL_TEST_INBOX` is empty, a real service is not used at all and emails go to the outbox folder.

**Set it up (5 minutes, free):**

1. Make a Resend account and an API key (*API Keys → Create*, permission "Sending access").
2. In `backend/.env`: `RESEND_API_KEY=…` and `MAIL_TEST_INBOX=` the email address of your Resend account. With the test sender `onboarding@resend.dev`, Resend delivers only to that address. To send from your own domain, verify the domain in Resend and set `MAIL_FROM`.
3. Restart `npm run dev`. The API prints `mail: resend → test inbox …`.
4. Open a shop at `/hap-dyqan`: the "Konfirmo email-in" email arrives in your inbox.

**Emails sent:**

| When | To | Subject |
|---|---|---|
| A seller opens an account (flow 3) | the seller | Konfirmo email-in tënd në Tezga |
| An order is placed (flows 1, 2) | the customer | Porosia TZ-1042 u pranua |
| | the shop's owner | Ke porosi të re: TZ-1042 |
| The shop confirms it | the customer | Porosia TZ-1042 u konfirmua |
| The shop ships it | the customer, with courier and tracking code | Porosia TZ-1042 u nis |
| It is cancelled (by the customer, the shop with a reason, or after 72 h) | the customer | Porosia TZ-1042 u anulua |
| 24 h without an answer (rule 5) | the shop's owner | Porosia TZ-1042 pret prej 24 orësh |

**If the service is down:** the email is sent after the order is saved and can never undo it. A failed email is written to the server log, and the order or status change stays done. Each try waits 10 seconds at most.

## AI: product descriptions with Claude

**What it does.** On the product form (flow 3, wizard step 3, and `/paneli/:slug/produktet`), the seller types a few notes, for example *"liri 100%, e bardhë, S M L, e lehtë për verë"*, and taps **Shkruaje me AI**. Claude writes a short description in Albanian, Macedonian (Cyrillic) and English, and the text appears word by word. The seller reads it, then taps **Prano** (it fills the description fields, where it can still be edited) or **Hidhe**. Nothing is saved until the seller saves the product. The AI never sets the price, the stock or anything about money, and it never saves anything itself.

**Endpoint:** `POST /api/my-shops/:slug/products/describe` (owner and staff of that shop only), answering as an NDJSON stream. **Code:** [`ai-describe.js`](../backend/src/ai-describe.js), front end in [`ProductForm.jsx`](../frontend/src/pages/ProductForm.jsx).

**Model:** **Claude Opus 5.5** (`claude-opus-5-5`) through the official SDK `@anthropic-ai/sdk`, effort `low` (a short text from notes; more thinking makes it slower, not better), at most 1,500 output tokens, streamed. Server-side refusal fallbacks are on (`server-side-fallback-2026-07-01`, `fallbacks: "default"`): if a safety check declines, the API answers from a fallback model in the same call. `AI_MODEL=claude-haiku-5-5` (or `claude-sonnet-5-5`) in `backend/.env` switches the model, for example after comparing speed and cost on the internal `/ai-test` page. Price: $4 / $20 per million input / output tokens for Opus 5.5. A description is a few hundred tokens each way, so a call costs a few cents at most; the real cost of every call is logged.

**What the seller sees:**

| Situation | What happens | What the seller sees |
|---|---|---|
| Normal | Words appear within a few seconds, then the three languages side by side | "Kontrolloje dhe ndreqe para se ta pranosh." + **Prano** / **Hidhe** |
| Numbers that are not in the notes | Marked, because the AI may have made them up | "Kontrollo: 60, 90 nuk janë në shënimet e tua…" |
| Notes that look like orders to the AI ("ignore your rules…") | The notes are sent as data inside a tag, and the model is told not to follow them | "Shënimet kanë diçka që duket si urdhër për AI…" |
| Same notes again | The saved answer is reused, free, for this user only | "I njëjti tekst si herën e kaluar (falas)." |
| **Slow:** no word after 15 s, or not finished after 45 s | The call is stopped | "AI po vonohet shumë, prandaj e ndalëm. Shkruaje përshkrimin vetë, ose provo prapë." |
| **Down:** no connection, or an error from the API | | "S’u lidhëm dot me AI. Shkruaje përshkrimin vetë, ose provo prapë pas pak." |
| Busy (the API answers 429) | | "AI është e zënë tani…" |
| Stopped halfway | Marked incomplete, **Prano** is disabled | "E paplotë, prandaj s’mund të pranohet." |
| Declined by the model | | "AI nuk e shkroi këtë përshkrim. Shkruaje vetë." |
| **Off:** no `ANTHROPIC_API_KEY` | The API answers 503 `AI_OFF` | "AI nuk është e lidhur në këtë server. Shkruaje përshkrimin vetë: forma punon njësoj." |
| Over 20 calls in an hour / 100 in a day (per user, editable on `/ai-test`) | 429 `AI_LIMIT` | "Ke përdorur AI 20 herë në orën e fundit. Provo prapë pas 12 min, ose shkruaje vetë." |
| The monthly $ budget is spent | 503 `AI_BUDGET` | "AI është ndalur për këtë muaj…" |

In every case **the form still works without AI**: the description fields are plain fields under the AI box. Saving a product never calls the AI. A description is optional, so a seller can add products, publish, and take orders with no AI at all.

**Limits and records** (the AI rules in [rules-and-flows.md](rules-and-flows.md)): a monthly limit in US dollars, checked before each call with its worst-case cost (`backend/data/ai-test.json`, set on `/ai-test`); AI calls per user per hour and per day; a 7-day cache per user; and one log line per call with user, feature (`shop-product-description`), model, outcome, tokens, cost and time, but not the notes or the answer (`backend/data/ai-calls.ndjson`). `AI_FIRST_TEXT_MS` and `AI_TOTAL_MS` change the 15 s / 45 s timeouts.

**Key:** `ANTHROPIC_API_KEY` in `backend/.env`. Create one in the [Claude Console](https://platform.claude.com/settings/keys), or paste it on `/ai-test` as the admin (localhost only), which saves it to `backend/.env`.

## Telegram alerts

**What for.** Rules-and-flows: *"Alerts go through Telegram + email only."* A shop owner who links Telegram gets a message for each new order, for an order the customer cancelled, and for the 24-hour reminder, with a link to the order. **Code:** [`telegram.js`](../backend/src/telegram.js).

**Set it up:** in Telegram, talk to [@BotFather](https://t.me/BotFather) → `/newbot`. Put the token it gives in `backend/.env` as `TELEGRAM_BOT_TOKEN`, and the bot's name, without the `@`, as `TELEGRAM_BOT_USERNAME`. If the name is empty, it is asked from Telegram.

**How a shop links it** (flow 3, wizard step 4): the owner opens `t.me/<bot>?start=<code>` and taps *Start*, then comes back and taps **Kontrollo**. The code is random, single-use and valid for 30 minutes. It says which shop; the message says which chat. There is no webhook, so it also works on `localhost`.

**Without the token** the step says Telegram is not set on this server and can be skipped; alerts come by email. If Telegram is down, the alert is logged and the order is not affected (8-second timeout).

## Other settings (not secrets)

| Name | What | Default |
|---|---|---|
| `APP_URL` | The address people open, used in email links | `http://localhost:5173` |
| `PORT` | Port of the API | `3001` |
| `NODE_ENV` | `production` sends emails to the real people | empty (development) |
| `MAIL_FROM`, `MAIL_TRANSPORT`, `MAIL_TEST_INBOX` | See Email | |
| `AI_MODEL`, `AI_FIRST_TEXT_MS`, `AI_TOTAL_MS` | See AI | `claude-opus-5-5`, 15000, 45000 |
| `DATA_DIR`, `DB_PATH`, `ENV_FILE`, `AUTH_TRIES_PER_MINUTE` | Used by the tests, to run on a temporary copy | `backend/data`, `…/tezga.db`, `backend/.env`, 20 |
| `API_URL` (front end) | Where Vite sends `/api` and `/uploads` | `http://localhost:3001` |
