# Flow 2: The shop takes the order to the end

**In one sentence:** after an order is placed, the shop's owner or staff confirms it or cancels it with a reason, hands it to the courier, and marks it completed or returned, while the customer gets an email at every step and can cancel it themselves while it is still new.

This joins steps 2–6 of *Flow 3: Owner handles the order* in [rules-and-flows.md](rules-and-flows.md) with steps 7–8 of *Flow 2* (the email to the customer, the alert to the owner) and rules 2, 4, 5 and 7. It starts where [flow 1](flow-1.md) ends. There is still no online payment: the courier collects the cash.

## Order of work

1. **Migration `003_flows_2_3.sql`.** Columns for the Telegram link, an index for the 72-hour check.
2. **Mail and Telegram** (`backend/src/mail.js`, `emails.js`, `telegram.js`, `notify.js`). Fakes in the tests.
3. **Back end.** Cancel, ship, complete, return, the customer's own cancel, the automatic 24 h reminder and 72 h cancel.
4. **Front end.** Buttons for every status on `/paneli/porosite/:id`, the status filter on `/paneli`, the timeline and "Anuloje" on `/porosite/:id`.
5. **Tests** for every endpoint (`backend/test/api.test.js`).

## Roles

The same as flow 1: the role is read from the database on every request.

| Role | In this flow |
|---|---|
| **customer** | Gets the emails, follows the status, cancels their own order while it is `new` |
| **owner**, **staff** | Every status change, only for orders of their own shop. Staff may do all of it ("manage orders, change order status") |
| **system** | The 10-minute check in `server.js`: the 24 h reminder and the 72 h automatic cancel |
| **admin** | Nothing in this flow |

## Order statuses

```
new ──► confirmed ──► shipped ──► completed
 │          │            │
 └──────────┴──► cancelled        └──► returned
```

| From | To | Who | Endpoint | What else happens |
|---|---|---|---|---|
| `new` | `confirmed` | owner, staff | `POST /api/shop/orders/:id/confirm` | Email to the customer |
| `new` | `cancelled` | customer | `POST /api/orders/:id/cancel` | Stock and coupon use back. Email to the customer, Telegram to the shop |
| `new`, `confirmed` | `cancelled` | owner, staff, with a reason | `POST /api/shop/orders/:id/cancel` | Stock and coupon use back. Email to the customer with the reason |
| `new` (after 72 h) | `cancelled` | system | none (timer) | Stock and coupon use back. Email to the customer |
| `confirmed` | `shipped` | owner, staff: courier name, tracking code optional | `POST /api/shop/orders/:id/ship` | Email to the customer with the courier and the code |
| `shipped` | `completed` | owner, staff | `POST /api/shop/orders/:id/complete` | Counts in "Sales this month" |
| `shipped` | `returned` | owner, staff | `POST /api/shop/orders/:id/return` | Stock back. The phone gets +1 refused delivery (rule 7) |

Every other move answers **409**. A shipped order cannot be cancelled: the courier has it, so it ends as `completed` or `returned`. (This fixes the old drawing in `data-model.md`, which had an arrow from `shipped` to `cancelled`.)

## Steps

| # | Who | What happens | Screen | Endpoint | Rules |
|---|---|---|---|---|---|
| 1 | customer | Places an order (flow 1, step 5). Gets the email "Porosia TZ-1042 u pranua" | `/d/:slug/porosit` | `POST /api/shops/:slug/orders` | 1 |
| 2 | system | The owner gets a Telegram message (if the shop linked Telegram) and an email: "Ke porosi të re: 2 copë, 24 €, Tetovë. Thirre klientin sot." with a link to the order | Telegram, email | none | |
| 3 | owner, staff | Sees the orders, filters by status, sees how many are new and the sales of this month | `/paneli` | `GET /api/shop/orders?status=new` | 15 |
| 4 | owner, staff | Opens the order, calls the customer. Taps **Konfirmo** or **Anuloje** with a reason. A cancelled order no longer counts in the 3 open orders of that phone (rule 6) | `/paneli/porosite/:id` | `GET /api/shop/orders/:id`, `POST …/confirm`, `POST …/cancel` | 2, 7 |
| 5 | owner, staff | Gives the package to the courier, types the courier name and the tracking code (optional), taps **Nise** | `/paneli/porosite/:id` | `POST /api/shop/orders/:id/ship` | |
| 6 | owner, staff | The courier brought the cash: taps **Përfundoje**. Or the customer refused the package: taps **U kthye** | `/paneli/porosite/:id` | `POST …/complete`, `POST …/return` | 2, 7 |
| 7 | customer | Sees the status, the times of every step, the courier and the tracking code. While the order is `new`, can tap **Anuloje porosinë** | `/porosite`, `/porosite/:id` | `GET /api/orders`, `GET /api/orders/:id`, `POST /api/orders/:id/cancel` | 4, own orders only |
| 8 | system | Every 10 minutes: a `new` order older than 24 h sends the shop one reminder; older than 72 h it is cancelled by the system and the stock goes back. **End of the flow** | none | none | 5 |

## Endpoints

| Endpoint | Role | Success | Refuses |
|---|---|---|---|
| `GET /api/shop/orders?status=` | owner, staff | 200, orders + `summary` (new count, sales this month per currency) | 400 unknown status, 403 customer |
| `POST /api/shop/orders/:id/cancel` | owner, staff | 200 | 400 no reason (3–200 letters), 404 not my shop, 409 not `new`/`confirmed` |
| `POST /api/shop/orders/:id/ship` | owner, staff | 200 | 400 no courier (2–60 letters), 404, 409 not `confirmed` |
| `POST /api/shop/orders/:id/complete` | owner, staff | 200 | 404, 409 not `shipped` |
| `POST /api/shop/orders/:id/return` | owner, staff | 200 | 404, 409 not `shipped` |
| `POST /api/orders/:id/cancel` | customer | 200 | 404 not mine, 409 not `new` |

The answers keep the error format of flow 1: `{ "error": "…", "code": "NOT_NEW", "fields": { … } }`.

## Business rules in this flow

| Rule | How it is enforced |
|---|---|
| **2. Stock back on cancel and return** | In the same transaction as the status change: `UPDATE orders … WHERE id = ? AND status IN (…) AND shop_id IN (my shops)`; only if one row changed, `stock = stock + quantity` for every line. A second click finds no row and gets 409, so stock never comes back twice |
| **4. The customer cancels only while `new`** | `WHERE id = ? AND customer_id = <me> AND status = 'new'` |
| **5. 72 hours** | `sweepOrders(now)` in `order-flow.js`, run by `server.js` at start and every 10 minutes. The 24 h reminder is sent once (`reminder_sent_at`) |
| **7. Refused deliveries** | `returned` adds 1 to `customer_phones.refused_count`. From 2 the shop sees "risky" (flow 1). It never blocks |
| **9. Coupon** | A cancelled order gives its coupon use back (`used_count - 1`). A returned one does not, because the coupon was used |
| **15. Own data only** | Every change has the shop or the customer in its `WHERE`. Someone else's order answers 404 |

## Emails and alerts

Sent **after** the transaction is saved, and never able to undo it: if the mail service is down, the order is still changed and the error goes to the server log. Text in Albanian, in the voice of the brand book. The list is in [integrations.md](integrations.md).

| When | To | Subject |
|---|---|---|
| Order placed | customer | Porosia TZ-1042 u pranua |
| Order placed | owner (email + Telegram) | Ke porosi të re: TZ-1042 |
| Confirmed | customer | Porosia TZ-1042 u konfirmua |
| Shipped | customer | Porosia TZ-1042 u nis |
| Cancelled (by anyone) | customer | Porosia TZ-1042 u anulua |
| Cancelled by the customer | owner (Telegram) | |
| 24 h without an answer | owner (email + Telegram) | Porosia TZ-1042 pret prej 24 orësh |

## Not in this flow

Statistics beyond "sales this month", editing an order after it is placed, partial returns, courier APIs (v1 does not do them), SMS (v1 does not do them).
