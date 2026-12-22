// Emails and Telegram alerts about orders (docs/flow-2.md → Emails and alerts).
// Called only after the change is saved. Nothing here can undo an order or a status change:
// a failed email is logged, never sent back to the browser as an error.
import { db } from './db.js'
import * as emails from './emails.js'
import { sendMail } from './mail.js'
import { sendTelegram } from './telegram.js'

const orderById = db.prepare(
  `SELECT o.*, s.name AS shop_name, s.slug AS shop_slug, s.currency, s.telegram_chat_id
     FROM orders o JOIN shops s ON s.id = o.shop_id WHERE o.id = ?`,
)
const itemsOf = db.prepare(
  'SELECT product_name, variant_label, quantity, line_total FROM order_items WHERE order_id = ? ORDER BY id',
)
const ownerEmail = db.prepare(
  `SELECT u.email FROM shop_members m JOIN users u ON u.id = m.user_id WHERE m.shop_id = ? AND m.role = 'owner'`,
)

function load(id) {
  const o = orderById.get(id)
  return o && { ...o, items: itemsOf.all(id) }
}

const pending = new Set()

// Runs one notification in the background and remembers it until it is done.
function later(name, fn) {
  const job = (async () => {
    try {
      await fn()
    } catch (err) {
      console.error(`notify ${name}:`, err)
    }
  })()
  pending.add(job)
  job.finally(() => pending.delete(job))
}

/** For the tests: wait until every email and alert started so far is done. */
export const notificationsDone = () => Promise.all([...pending])

/** Flow 2, steps 1–2: the customer's receipt, and the alert to the shop. */
export function orderPlaced(id) {
  later('orderPlaced', async () => {
    const o = load(id)
    const owner = ownerEmail.get(o.shop_id)?.email
    await Promise.all([
      o.email && sendMail(emails.orderPlaced(o)),
      owner && sendMail(emails.newOrderForShop(o, owner)),
      sendTelegram(o.telegram_chat_id, emails.telegram.newOrder(o)),
    ])
  })
}

/** Flow 2, steps 4–8: tells the customer what happened. Completed and returned send nothing. */
export function statusChanged(id) {
  later('statusChanged', async () => {
    const o = load(id)
    const template = { confirmed: emails.orderConfirmed, shipped: emails.orderShipped, cancelled: emails.orderCancelled }[o.status]
    await Promise.all([
      template && o.email && sendMail(template(o)),
      o.status === 'cancelled' && o.cancelled_by === 'customer' &&
        sendTelegram(o.telegram_chat_id, emails.telegram.cancelledByCustomer(o)),
    ])
  })
}

/** Rule 5: a new order waits for 24 hours. */
export function reminder(id) {
  later('reminder', async () => {
    const o = load(id)
    const owner = ownerEmail.get(o.shop_id)?.email
    await Promise.all([
      owner && sendMail(emails.reminderForShop(o, owner)),
      sendTelegram(o.telegram_chat_id, emails.telegram.reminder(o)),
    ])
  })
}
