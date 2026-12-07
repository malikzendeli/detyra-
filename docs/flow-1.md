# Flow 1: A customer orders, the shop confirms

**In one sentence:** a signed-in customer opens a shop, picks products, sees the exact total to pay at the door and places a cash-on-delivery order; the shop's owner (or staff) sees it in their own panel and confirms it.

This is the first flow we build. It joins *Flow 2: Customer places an order* with steps 1–2 of *Flow 3: Owner handles the order* from [rules-and-flows.md](rules-and-flows.md). The flow ends when the order is saved in the database as `confirmed`. There is no online payment in Tezga: the customer pays the courier in cash.

## Order of work

1. **Sign-up, sign-in, roles.** Migration `002_accounts.sql`, the Better Auth library, "closed by default" API, `/kycu` and `/regjistrohu`.
2. **Back end of the flow.** Shop, quote, order, my orders, shop orders, confirm.
3. **Front end of the flow.** One screen per step below.
4. **Seed users and shops, two automated tests, then try to break it.**

## Roles

The role is read from the database on every request. It is never sent by the browser.

| Role | How the back end knows | In this flow |
|---|---|---|
| **customer** | Signed in, not an admin, not a member of a shop. Every new sign-up is a customer | Steps 1–6 |
| **owner** | `shop_members.role = 'owner'` | Steps 7–8, only in their own shop |
| **staff** | `shop_members.role = 'staff'` | Steps 7–8, only in the shop they work for |
| **admin** | `users.is_tezga_admin = 1` | No step. Can only open the internal `/ai-test` page |

Owners, staff and the admin come from the seed data for now. "Seller signs up and opens a shop" is a later flow.

## Steps

| # | Who | What happens | Screen | Endpoint | Rules |
|---|---|---|---|---|---|
| 1 | Visitor → customer | Creates an account (name, email, password) or signs in, and returns to the page they wanted | `/regjistrohu`, `/kycu` | `POST /api/auth/sign-up/email`, `POST /api/auth/sign-in/email`, `GET /api/me` | Roles |
| 2 | customer | Opens the shop link, filters by category, picks a variant (size/colour) and quantity, adds to cart | `/d/:slug` | `GET /api/shops/:slug` | 3, 10, 11 |
| 3 | customer | Checks the cart, changes quantities, tries a coupon | `/d/:slug/shporta` | `POST /api/shops/:slug/quote` | 3, 9, 10 |
| 4 | customer | Enters first name, last name, phone, city, address and an optional note, and sees the **final total to pay at the door** | `/d/:slug/porosit` | `POST /api/shops/:slug/quote` | 1, 6, 8, 9 |
| 5 | customer | Taps **Porosit**. The back end checks everything again, reserves the stock and saves the order as `new` with a number (`TZ-1001`) | `/d/:slug/porosit` | `POST /api/shops/:slug/orders` | 1, 2, 3, 6, 8, 9, 11 |
| 6 | customer | Sees the order number and status, now and later in "My orders" | `/porosite/:id`, `/porosite` | `GET /api/orders/:id`, `GET /api/orders` | Own orders only |
| 7 | owner, staff | Sees the new order in the list, opens it, calls the customer. A phone with 2 refused deliveries is marked "risky" | `/paneli`, `/paneli/porosite/:id` | `GET /api/shop/orders`, `GET /api/shop/orders/:id` | 7, 15, own shop only |
| 8 | owner, staff | Taps **Konfirmo**. The order becomes `confirmed`, and the customer sees it too. **End of the flow** | `/paneli/porosite/:id` | `POST /api/shop/orders/:id/confirm` | Only `new` → `confirmed` |

Anyone signed in can sign out from the header (`POST /api/auth/sign-out`).

## Endpoints

Everything under `/api` is **closed by default**: a route that forgets to name its roles still refuses signed-out requests, and the three `auth` routes are the only exceptions. `/health` is outside `/api`, is public and returns no user data.

| Endpoint | Role | Success | Whose data |
|---|---|---|---|
| `POST /api/auth/sign-up/email` | public | 200 | Creates a customer |
| `POST /api/auth/sign-in/email` | public | 200 | |
| `POST /api/auth/sign-out` | public | 200 | Ends the caller's own session |
| `GET /api/me` | any signed-in user | 200 | The caller |
| `GET /api/shops/:slug` | customer | 200 | Public catalogue of one shop, never its orders or customers |
| `POST /api/shops/:slug/quote` | customer | 200 | Saves nothing |
| `POST /api/shops/:slug/orders` | customer | 201 | `customer_id` comes from the session |
| `GET /api/orders` | customer | 200 | `WHERE customer_id = <me>` |
| `GET /api/orders/:id` | customer | 200 | `WHERE id = ? AND customer_id = <me>` |
| `GET /api/shop/orders` | owner, staff | 200 | `WHERE shop_id IN (shops where I am a member)` |
| `GET /api/shop/orders/:id` | owner, staff | 200 | same |
| `POST /api/shop/orders/:id/confirm` | owner, staff | 200 | same |
| `/api/ai-test/*` (internal, not part of the flow) | admin | | |

### When something is wrong

Every error is JSON: `{ "error": "message in Albanian", "code": "OUT_OF_STOCK", "fields": { … } }` (`fields` only when a form field is wrong).

| Status | When |
|---|---|
| **400** | A field is missing or invalid, or the JSON is broken. For example, a phone that is not +383 / +389 |
| **401** | Signed out, the session has ended, or the email/password is wrong |
| **403** | Signed in, but with the wrong role, or the request comes from another website |
| **404** | It does not exist, **or it belongs to someone else**. The answer is the same, so nobody can find out which ids exist |
| **409** | A business rule says no: not enough stock, shop closed, 3 open orders, coupon not valid, price changed, order already confirmed |
| **422** | Sign-up with an email that already has an account |
| **429** | More than 20 sign-in or sign-up attempts in a minute from one address |
| **500** | Our own mistake. Details go to the server log, never to the browser |

## Business rules in this flow

All are enforced in the back end. The front end only repeats them to help the customer earlier.

| Rule | How it is enforced |
|---|---|
| **3. Never more than the stock** (the most important rule here) | Inside one transaction: `UPDATE product_variants SET stock = stock - ? WHERE id = ? AND stock >= ?`. If no row changes, the whole order is undone and the answer is 409. The same variant sent on two lines is added up first. `CHECK (stock >= 0)` in the database is the second lock |
| **1. The price you see is the price you pay** | Prices are read from the database, never from the request. The browser sends back the total the customer saw (`expected_total`). If it is no longer right, the answer is 409 and the customer sees the new total before deciding |
| **2. Stock is reserved when ordering** | The same transaction as rule 3 |
| **6. Phone and spam** | +383 or +389 and 8 digits (spaces, dashes and `00` are cleaned first). At most 3 open (`new`/`confirmed`) orders per phone per shop |
| **7. Risky phone** | `refused_count >= 2` shows a warning to the shop. It never blocks |
| **8. Delivery** | City price, or the "other cities" price, or free from the shop's threshold (compared with the subtotal before the coupon) |
| **9. Coupon** | One per order: active, inside its dates, under its limit, above its minimum. The discount is never bigger than the subtotal |
| **10. Currency** | Always the shop's own currency |
| **11. Closed shop** | Paused, suspended, or with its trial or paid period over: the customer sees "temporarily closed", and an order gets 409. A draft shop does not exist for customers (404) |
| **15. Customer data belongs to the shop** | An order is visible only to its customer and to the shop that received it |

## Not in this flow (next weekends)

Cancelling by the customer (rule 4) or the shop, the 72-hour automatic cancel (rule 5), shipped / completed / returned, Telegram and email alerts, email verification and password reset, seller sign-up, the language switch (screens are in Albanian for now), product photos and the 18+ screen (rule 16).

## Try it

See [README → Try flow 1](../README.md#try-flow-1) for the commands and the test logins. Screenshots of every step: [screenshots/flow-1.pdf](screenshots/flow-1.pdf).
