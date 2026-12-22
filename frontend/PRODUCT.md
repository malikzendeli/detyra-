# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Shop owner and staff** (primary): small sellers in Kosovo and North Macedonia who sell today through Instagram and WhatsApp DMs (clothing and cosmetics boutiques with 2k–50k followers first; later phone accessories, home bakers, handmade). They work from a phone, mostly in the evening and on weekends, between other work. Job: open a shop in one sitting, then confirm, ship and close orders fast, and call the customer when needed.
- **End customer**: arrives from an Instagram bio or a WhatsApp status link, on a phone. Job: see the products and the real price with delivery, and order with cash on delivery in their own language.
- **Tezga admin** (internal only): the `/ai-test` page.

## Product Purpose

Tezga gives a small shop its own online store in Albanian, Macedonian and English in one day. Customers order with cash on delivery, and every order arrives on the owner's phone (email, Telegram) instead of getting lost in DMs. Success: a seller opens a shop and gets a first real order; orders are confirmed within 24 h; nothing gets lost.

## Positioning

The only shop builder made for how people here buy: Albanian and Macedonian, cash on delivery, delivery price per city, orders straight to the phone, €15/month, no commission per order, running the same day. Global builders (Shopify, Ecwid) are card-first, English-first and over twice the price; GjirafaMall takes away the seller's own brand.

## Operating Context

- The seller's world: Instagram posts and DMs, WhatsApp status, a notebook or Excel for orders, couriers (e.g. Postë Express) who deliver in 24–48 h and collect cash, phone calls to confirm orders.
- Cities: Prishtinë, Prizren, Tetovë, Shkup, Gostivar. Currencies: € (Kosovo), den (North Macedonia).
- The three built flows (source of truth: `docs/rules-and-flows.md`, `docs/flow-1.md`, `flow-2.md`, `flow-3.md`):
  1. A signed-in customer orders in a shop (cart, coupon, delivery per city, checkout); the owner confirms.
  2. After the order: confirm / cancel with reason / ship (courier, tracking code) / complete / returned; the customer can cancel while new; email at every step; 24 h reminder, 72 h auto-cancel.
  3. A seller opens a shop: account, shop name and address, email confirmation, logo, delivery prices, first products (AI-drafted description the seller approves), Telegram, publish, share text for Instagram and WhatsApp.

## Capabilities and Constraints

- React 19 + Vite + React Router 7 front end; Express + SQLite back end. All business rules live in the back end; the redesign changes screens only, never rules, endpoints or tests (confirmed 22 Dec 2026).
- Cash on delivery only. Money in minor units. Customer-facing text in sq / mk / en, Albanian by default; the app UI is in Albanian.
- One account is one role (customer, owner, staff, admin). Customers must be signed in to order in v1.
- AI only drafts text a person approves; the app works the same without it.
- Pages are lazy-loaded with content-shaped skeletons; no sideways scroll at 375 px; animations short and off under `prefers-reduced-motion`; Lighthouse Performance ≥ 80 on the main pages (currently 97).
- v1 will not do: card payments, the things listed in `docs/rules-and-flows.md` → "What version 1 will NOT do".
- Terminology: *dyqan* (shop), *porosi* (order), *shporta* (cart), *dërgesa* (delivery), *paneli* (the seller's panel), *pagesë në dorëzim* (cash on delivery). Never "platform" or "checkout flow".

## Brand Commitments

- **Name:** Tezga (*tezgë* / *тезга*, the market stall). Stays.
- **Logo:** the market stall with a striped awning above a counter, plus the lowercase wordmark `tezga` (`docs/brand/`). Stays, including its awning colours (the brand book forbids recolouring the awning).
- **Colours and fonts:** open to replacement in the redesign (confirmed 22 Dec 2026); `docs/brand-book.md` must be updated to match.
- **Taglines:** "Dyqani yt online, sot." / "Твојата продавница онлајн, денес." / "Your shop online, today."
- **Voice:** Direct · Warm · Local. Short sentences, numbers instead of adjectives, no tech words, informal *ti* / *ти*, local examples (Prishtinë, Tetovë, couriers, cash on delivery).

## Evidence on Hand

- Pricing: €15/month or €150/year, 14 days free without a card, no commission; founding shops €9/month; €49 setup service (`docs/business.md`).
- Seed data: shops Butiku Era, Teknika Lumi, Lumi Sport; test accounts in `README.md`.
- No real testimonials, interviews, customer counts or press yet: do not invent them.
- No product photography: shops upload their own photos; placeholders must not pretend to be real products.

## Product Principles

1. The phone is the shop counter: every screen works one-handed on a 375 px phone first.
2. An order is never lost: what needs action now (new orders, the next step) is always the first thing on the screen.
3. The price you see is the price you pay: totals with delivery are always visible before ordering.
4. Talk like a neighbour, not like software.
5. The seller stays in charge: Tezga and its AI suggest, the seller decides.

## Accessibility & Inclusion

WCAG AA contrast for text; keyboard reachable; labels on every field; full support for ë, ç and Macedonian Cyrillic; motion off under `prefers-reduced-motion`.
