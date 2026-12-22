// Flow 2: the order after "confirmed". Cancel, ship, complete, return, the customer's own cancel,
// and the automatic 24 h reminder / 72 h cancel (rule 5). Status moves: docs/flow-2.md.
//
// Every move is one UPDATE that names the statuses it may start from and whose order it is. If no
// row changes, nothing else happens (no stock comes back twice) and the answer is 404 or 409.
import { db, transaction } from './db.js'
import { invalidFields, ruleBroken } from './errors.js'
import * as notify from './notify.js'
import { customerOrder, IN_MY_SHOPS, readId, shopOrder } from './orders.js'

const NOW = "strftime('%Y-%m-%dT%H:%M:%SZ', 'now')"
const HOUR = 60 * 60 * 1000
export const REMIND_AFTER_MS = 24 * HOUR
export const CANCEL_AFTER_MS = 72 * HOUR

const STATUS_NAME = {
  new: 'e re', confirmed: 'e konfirmuar', shipped: 'e nisur',
  completed: 'e përfunduar', cancelled: 'e anuluar', returned: 'e kthyer',
}

// ---------- Stock and coupon back (rules 2 and 9) ----------

const itemsToRestock = db.prepare('SELECT variant_id, quantity FROM order_items WHERE order_id = ? AND variant_id IS NOT NULL')
const restock = db.prepare('UPDATE product_variants SET stock = stock + ? WHERE id = ?')
const giveCouponBack = db.prepare(
  'UPDATE coupons SET used_count = used_count - 1 WHERE used_count > 0 AND id = (SELECT coupon_id FROM orders WHERE id = ?)',
)
const addRefusal = db.prepare(
  'UPDATE customer_phones SET refused_count = refused_count + 1 WHERE id = (SELECT customer_phone_id FROM orders WHERE id = ?)',
)

function stockBack(orderId) {
  for (const { variant_id, quantity } of itemsToRestock.all(orderId)) restock.run(quantity, variant_id)
}

// ---------- The shop's moves ----------

const MOVES = {
  cancel: {
    from: ['new', 'confirmed'],
    set: `status = 'cancelled', cancelled_at = ${NOW}, cancelled_by = 'shop', cancel_reason = :reason`,
    after: (id) => {
      stockBack(id)
      giveCouponBack.run(id)
    },
    refuse: 'Vetëm një porosi e re ose e konfirmuar mund të anulohet. Një porosi e nisur përfundon ose kthehet.',
  },
  ship: {
    from: ['confirmed'],
    set: `status = 'shipped', shipped_at = ${NOW}, courier_name = :courier_name, tracking_code = :tracking_code`,
    refuse: 'Vetëm një porosi e konfirmuar mund të niset. Konfirmoje së pari.',
  },
  complete: {
    from: ['shipped'],
    set: `status = 'completed', completed_at = ${NOW}`,
    refuse: 'Vetëm një porosi e nisur mund të përfundohet.',
  },
  return: {
    from: ['shipped'],
    set: `status = 'returned', returned_at = ${NOW}`,
    after: (id) => {
      stockBack(id)
      addRefusal.run(id) // rule 7
    },
    refuse: 'Vetëm një porosi e nisur mund të kthehet.',
  },
}

for (const move of Object.values(MOVES)) {
  const from = move.from.map((s) => `'${s}'`).join(', ')
  move.update = db.prepare(`UPDATE orders SET ${move.set} WHERE id = :id AND status IN (${from}) AND ${IN_MY_SHOPS}`)
  move.params = (move.set.match(/:\w+/g) ?? []).map((p) => p.slice(1))
}

function text(body, name, min, max, message, fields) {
  const value = typeof body?.[name] === 'string' ? body[name].trim() : ''
  if (value.length < min || value.length > max) fields[name] = message
  return value
}

function readMove(name, body) {
  const fields = {}
  const values = {}
  if (name === 'cancel') {
    values.reason = text(body, 'reason', 3, 200, 'Shkruaj pse po e anulon (3–200 shkronja). Klienti e lexon në email.', fields)
  }
  if (name === 'ship') {
    values.courier_name = text(body, 'courier_name', 2, 60, 'Shkruaj emrin e korrierit.', fields)
    values.tracking_code = text(body, 'tracking_code', 0, 60, 'Kodi mund të ketë më së shumti 60 shenja.', fields) || null
  }
  if (Object.keys(fields).length) throw invalidFields(fields)
  return values
}

/** Route for POST /api/shop/orders/:id/<move>. */
export const shopMove = (name) => (req, res) => {
  const move = MOVES[name]
  const id = readId(req.params.id)
  const values = readMove(name, req.body)
  const changed = transaction(() => {
    const params = Object.fromEntries(move.params.map((p) => [p, values[p]]))
    const { changes } = move.update.run({ id, ...params }, req.user.id)
    if (changes === 1) move.after?.(id)
    return changes === 1
  })
  const order = shopOrder(id, req.user.id) // 404 when it is not in my shop
  if (!changed) throw ruleBroken('WRONG_STATUS', `Porosia ${order.number} është ${STATUS_NAME[order.status]}. ${move.refuse}`)
  notify.statusChanged(id)
  res.json({ order })
}

// ---------- The customer's own cancel (rule 4) ----------

const cancelMine = db.prepare(
  `UPDATE orders SET status = 'cancelled', cancelled_at = ${NOW}, cancelled_by = 'customer', cancel_reason = ?
    WHERE id = ? AND customer_id = ? AND status = 'new'`,
)

export function cancelMyOrder(req, res) {
  const id = readId(req.params.id)
  const fields = {}
  const reason = text(req.body, 'reason', 0, 200, 'Arsyeja mund të ketë më së shumti 200 shkronja.', fields)
  if (Object.keys(fields).length) throw invalidFields(fields)
  const changed = transaction(() => {
    const { changes } = cancelMine.run(reason || null, id, req.user.id)
    if (changes === 1) {
      stockBack(id)
      giveCouponBack.run(id)
    }
    return changes === 1
  })
  const order = customerOrder(id, req.user.id) // 404 when it is not mine
  if (!changed) {
    const call = order.shop_phone ? ` Për ta anuluar, thirre dyqanin: ${order.shop_phone}.` : ''
    throw ruleBroken('NOT_NEW', `Porosia ${order.number} është ${STATUS_NAME[order.status]}, prandaj s’mund ta anulosh vetë.${call}`)
  }
  notify.statusChanged(id)
  res.json({ order })
}

// ---------- Rule 5: every 10 minutes ----------

const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z')
const waitingSince = db.prepare("SELECT id FROM orders WHERE status = 'new' AND created_at <= ? ORDER BY id")
const markReminded = db.prepare(
  `UPDATE orders SET reminder_sent_at = ${NOW} WHERE id = ? AND status = 'new' AND reminder_sent_at IS NULL`,
)
const cancelBySystem = db.prepare(
  `UPDATE orders SET status = 'cancelled', cancelled_at = ${NOW}, cancelled_by = 'system',
          cancel_reason = 'Dyqani s’e konfirmoi brenda 72 orëve.'
    WHERE id = ? AND status = 'new'`,
)

/** Cancels new orders older than 72 h and reminds the shop about those older than 24 h. */
export function sweepOrders(now = Date.now()) {
  const cancelled = []
  const reminded = []
  for (const { id } of waitingSince.all(iso(now - CANCEL_AFTER_MS))) {
    const done = transaction(() => {
      if (cancelBySystem.run(id).changes !== 1) return false
      stockBack(id)
      giveCouponBack.run(id)
      return true
    })
    if (done) {
      cancelled.push(id)
      notify.statusChanged(id)
    }
  }
  for (const { id } of waitingSince.all(iso(now - REMIND_AFTER_MS))) {
    if (markReminded.run(id).changes === 1) {
      reminded.push(id)
      notify.reminder(id)
    }
  }
  return { cancelled, reminded }
}
