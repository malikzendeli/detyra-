// Orders: the customer places and follows their own, the shop sees and confirms its own (flow 1, steps 5-8).
// The later status changes (cancel, ship, complete, return) are in order-flow.js (flow 2).
// Who may see an order is part of every query (customer_id / shop_members), never a check afterwards.
import { db, transaction } from './db.js'
import { invalidFields, notFound, ruleBroken } from './errors.js'
import * as notify from './notify.js'
import { findShop, formatMoney, outOfStock, priceOrder, readItems } from './pricing.js'
import { readCoupon } from './shops.js'

const MAX_OPEN_ORDERS = 3 // rule 6
const RISKY_AFTER = 2 // rule 7
export const STATUSES = ['new', 'confirmed', 'shipped', 'completed', 'cancelled', 'returned']

// ---------- Placing an order ----------

/** "+383 44 123-456" and "00383 44 123 456" -> "+38344123456", or null when it is not +383/+389 (rule 6). */
export function cleanPhone(value) {
  if (typeof value !== 'string') return null
  const phone = value.replace(/[\s\-/.()]/g, '').replace(/^00/, '+')
  return /^\+38[39][1-9]\d{7}$/.test(phone) ? phone : null
}

function readDelivery(body) {
  const fields = {}
  const read = (name, min, max, message) => {
    const value = typeof body[name] === 'string' ? body[name].trim() : ''
    if (value.length < min || value.length > max) fields[name] = message
    return value
  }
  const details = {
    first_name: read('first_name', 2, 60, 'Shkruaj emrin.'),
    last_name: read('last_name', 2, 60, 'Shkruaj mbiemrin.'),
    phone: cleanPhone(body.phone),
    city: read('city', 2, 60, 'Zgjidh ose shkruaj qytetin.'),
    address: read('address', 5, 200, 'Shkruaj adresën: rruga dhe numri.'),
    note: read('note', 0, 500, 'Shënimi mund të ketë më së shumti 500 shkronja.') || null,
  }
  if (!details.phone) {
    fields.phone = 'Shkruaj një numër nga Kosova (+383) ose Maqedonia e Veriut (+389), p.sh. +383 44 123 456.'
  }
  if (!Number.isSafeInteger(body.expected_total) || body.expected_total < 0) {
    fields.expected_total = 'Mungon totali që ke parë para porosisë.'
  }
  if (Object.keys(fields).length) throw invalidFields(fields)
  return details
}

const reserveStock = db.prepare('UPDATE product_variants SET stock = stock - ? WHERE id = ? AND stock >= ?')
const rememberPhone = db.prepare(
  'INSERT INTO customer_phones (shop_id, phone) VALUES (?, ?) ON CONFLICT (shop_id, phone) DO NOTHING',
)
const phoneInShop = db.prepare('SELECT id FROM customer_phones WHERE shop_id = ? AND phone = ?')
const openOrdersOfPhone = db.prepare(
  "SELECT COUNT(*) AS n FROM orders WHERE customer_phone_id = ? AND status IN ('new', 'confirmed')",
)
const lastNumber = db.prepare('SELECT MAX(CAST(SUBSTR(number, 4) AS INTEGER)) AS n FROM orders WHERE shop_id = ?')
const countCoupon = db.prepare('UPDATE coupons SET used_count = used_count + 1 WHERE id = ?')
const insertOrder = db.prepare(
  `INSERT INTO orders (shop_id, customer_id, customer_phone_id, coupon_id, number, status,
                       first_name, last_name, phone, email, city, address, note,
                       subtotal, delivery_price, discount, total)
   VALUES (:shop_id, :customer_id, :customer_phone_id, :coupon_id, :number, 'new',
           :first_name, :last_name, :phone, (SELECT email FROM users WHERE id = :customer_id), :city, :address, :note,
           :subtotal, :delivery_price, :discount, :total)`,
)
const insertItem = db.prepare(
  `INSERT INTO order_items (order_id, product_id, variant_id, product_name, variant_label, unit_price, quantity, line_total)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
)

/** Saves one order for this customer, or throws and saves nothing. Returns the order id. */
export function placeOrder(customerId, slug, body) {
  const shopSlug = findShop(slug).slug
  const quantities = readItems(body.items)
  const couponCode = readCoupon(body.coupon)
  const to = readDelivery(body)

  return transaction(() => {
    const shop = findShop(shopSlug) // read again inside the transaction, so nothing can change meanwhile
    const price = priceOrder(shop, { quantities, city: to.city, couponCode }) // rules 3, 8, 9, 10, 11

    // Rule 1: the customer pays exactly what they saw. If it changed, they decide again.
    if (price.total !== body.expected_total) {
      throw ruleBroken(
        'PRICE_CHANGED',
        `Çmimi ka ndryshuar: totali tani është ${formatMoney(price.total, shop.currency)}. Shikoje dhe porosit prapë.`,
        { total: price.total },
      )
    }

    // Rule 6: at most 3 open orders per phone in one shop.
    rememberPhone.run(shop.id, to.phone)
    const phoneId = phoneInShop.get(shop.id, to.phone).id
    if (openOrdersOfPhone.get(phoneId).n >= MAX_OPEN_ORDERS) {
      throw ruleBroken(
        'TOO_MANY_OPEN_ORDERS',
        `Ky numër telefoni ka ${MAX_OPEN_ORDERS} porosi të hapura në këtë dyqan. Prit derisa të mbyllet njëra.`,
      )
    }

    // Rules 2 and 3: take the stock only if it is still there.
    for (const line of price.lines) {
      const { changes } = reserveStock.run(line.quantity, line.variant_id, line.quantity)
      if (changes !== 1) throw outOfStock([line])
    }
    if (price.coupon) countCoupon.run(price.coupon.id)

    const { lastInsertRowid: orderId } = insertOrder.run({
      ...to,
      shop_id: shop.id,
      customer_id: customerId,
      customer_phone_id: phoneId,
      coupon_id: price.coupon?.id ?? null,
      number: `TZ-${(lastNumber.get(shop.id).n ?? 1000) + 1}`,
      city: price.city,
      subtotal: price.subtotal,
      delivery_price: price.delivery_price,
      discount: price.discount,
      total: price.total,
    })
    for (const l of price.lines) {
      insertItem.run(
        orderId, l.product_id, l.variant_id, l.product_name, l.variant_label, l.unit_price, l.quantity, l.line_total,
      )
    }
    return Number(orderId)
  })
}

// ---------- Reading orders ----------

const FIELDS = `o.id, o.number, o.status, o.first_name, o.last_name, o.phone, o.city, o.address, o.note,
  o.subtotal, o.delivery_price, o.discount, o.total, o.courier_name, o.tracking_code,
  o.cancel_reason, o.cancelled_by, o.created_at, o.confirmed_at, o.shipped_at, o.completed_at,
  o.cancelled_at, o.returned_at, s.name AS shop_name, s.slug AS shop_slug, s.currency`
const ITEM_COUNT = '(SELECT SUM(quantity) FROM order_items i WHERE i.order_id = o.id) AS item_count'
const FROM = 'FROM orders o JOIN shops s ON s.id = o.shop_id'
export const IN_MY_SHOPS = 'shop_id IN (SELECT shop_id FROM shop_members WHERE user_id = ?)'

const ordersOfCustomer = db.prepare(
  `SELECT o.id, o.number, o.status, o.total, o.created_at, s.name AS shop_name, s.slug AS shop_slug, s.currency, ${ITEM_COUNT}
     ${FROM} WHERE o.customer_id = ? ORDER BY o.id DESC LIMIT 200`,
)
// The shop's phone too: after confirming, the customer can only cancel by calling the shop (rule 4).
const orderOfCustomer = db.prepare(`SELECT ${FIELDS}, s.phone AS shop_phone ${FROM} WHERE o.id = ? AND o.customer_id = ?`)

// status = NULL means every status.
const ordersOfMyShops = db.prepare(
  `SELECT o.id, o.number, o.status, o.first_name, o.last_name, o.city, o.total, o.created_at,
          s.name AS shop_name, s.currency, ${ITEM_COUNT}
     ${FROM} WHERE o.${IN_MY_SHOPS} AND (:status IS NULL OR o.status = :status)
    ORDER BY o.status = 'new' DESC, o.id DESC LIMIT 200`,
)
const countsOfMyShops = db.prepare(
  `SELECT status, COUNT(*) AS n FROM orders WHERE ${IN_MY_SHOPS} GROUP BY status`,
)
// "The sale counts in statistics" (flow 3 of rules-and-flows, step 4): completed this calendar month (UTC).
const salesOfMyShops = db.prepare(
  `SELECT s.currency, COUNT(*) AS orders, SUM(o.total) AS total
     ${FROM} WHERE o.${IN_MY_SHOPS} AND o.status = 'completed' AND o.completed_at >= ?
    GROUP BY s.currency ORDER BY s.currency`,
)
const orderOfMyShops = db.prepare(
  `SELECT ${FIELDS}, c.refused_count
     ${FROM} JOIN customer_phones c ON c.id = o.customer_phone_id
    WHERE o.id = ? AND o.${IN_MY_SHOPS}`,
)
const confirmInMyShops = db.prepare(
  `UPDATE orders SET status = 'confirmed', confirmed_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
    WHERE id = ? AND status = 'new' AND ${IN_MY_SHOPS}`,
)
const itemsOfOrder = db.prepare(
  'SELECT product_name, variant_label, unit_price, quantity, line_total FROM order_items WHERE order_id = ? ORDER BY id',
)

const noOrder = () => notFound('Kjo porosi nuk u gjet.')

export function readId(value) {
  if (!/^[1-9]\d{0,14}$/.test(value)) throw noOrder()
  return Number(value)
}

export function customerOrder(id, userId) {
  const order = orderOfCustomer.get(id, userId)
  if (!order) throw noOrder()
  return { ...order, items: itemsOfOrder.all(order.id) }
}

export function shopOrder(id, userId) {
  const order = orderOfMyShops.get(id, userId)
  if (!order) throw noOrder()
  return { ...order, is_risky: order.refused_count >= RISKY_AFTER, items: itemsOfOrder.all(order.id) }
}

// ---------- Routes ----------

export function createOrder(req, res) {
  const id = placeOrder(req.user.id, req.params.slug, req.body ?? {})
  notify.orderPlaced(id) // after the order is saved; an email that fails never undoes it
  res.status(201).json({ order: customerOrder(id, req.user.id) })
}

export function listMyOrders(req, res) {
  res.json({ orders: ordersOfCustomer.all(req.user.id) })
}

export function getMyOrder(req, res) {
  res.json({ order: customerOrder(readId(req.params.id), req.user.id) })
}

export function listShopOrders(req, res) {
  const status = req.query.status ?? null
  if (status !== null && !STATUSES.includes(status)) {
    throw invalidFields({ status: `Statusi duhet të jetë një nga: ${STATUSES.join(', ')}.` })
  }
  const monthStart = new Date().toISOString().slice(0, 7) + '-01T00:00:00Z'
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]))
  for (const row of countsOfMyShops.all(req.user.id)) counts[row.status] = row.n
  res.json({
    orders: ordersOfMyShops.all({ status }, req.user.id),
    summary: { counts, sales_this_month: salesOfMyShops.all(req.user.id, monthStart) },
  })
}

export function getShopOrder(req, res) {
  res.json({ order: shopOrder(readId(req.params.id), req.user.id) })
}

export function confirmOrder(req, res) {
  const id = readId(req.params.id)
  const { changes } = confirmInMyShops.run(id, req.user.id)
  const order = shopOrder(id, req.user.id) // 404 when it is not in my shop
  if (changes !== 1) {
    throw ruleBroken('NOT_NEW', `Porosia ${order.number} nuk është më e re, prandaj s’mund të konfirmohet.`)
  }
  notify.statusChanged(id)
  res.json({ order })
}
