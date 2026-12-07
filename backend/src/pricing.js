// What an order costs and whether it is allowed: stock, delivery, coupon, shop open or closed.
// Used twice, with the same code: for the quote (shows the total) and when the order is saved.
import { db } from './db.js'
import { invalidFields, notFound, ruleBroken } from './errors.js'

const MAX_QUANTITY = 99
const MAX_LINES = 50

const shopBySlug = db.prepare("SELECT * FROM shops WHERE slug = ? AND status <> 'draft'")
const citiesOfShop = db.prepare('SELECT city, price FROM delivery_prices WHERE shop_id = ? ORDER BY city')
const couponByCode = db.prepare('SELECT * FROM coupons WHERE shop_id = ? AND code = ?')
// The shop id is part of the query: a variant of another shop simply does not exist here.
const variantInShop = db.prepare(
  `SELECT v.id, v.product_id, v.size, v.color, v.stock, p.name_sq AS product_name,
          COALESCE(v.price, p.price) AS unit_price
     FROM product_variants v JOIN products p ON p.id = v.product_id
    WHERE v.id = ? AND p.shop_id = ? AND p.is_active = 1`,
)

const isPast = (iso) => iso !== null && Date.parse(iso) <= Date.now()

/** A published shop by its address, or 404. Draft shops do not exist for customers. */
export function findShop(slug) {
  const shop = shopBySlug.get(String(slug).toLowerCase())
  if (!shop) throw notFound('Ky dyqan nuk ekziston. Kontrollo linkun.')
  return shop
}

/** Rule 11: closed when paused or suspended, or when the trial or the paid period is over. */
export function isOpen(shop) {
  if (shop.status === 'trial') return !isPast(shop.trial_ends_at)
  if (shop.status === 'active') return !isPast(shop.paid_until)
  return false
}

export const citiesFor = (shop) => citiesOfShop.all(shop.id)

/** Checks the shape of `items` and adds up lines with the same variant (so rule 3 sees the real sum). */
export function readItems(items) {
  const bad = (message) => invalidFields({ items: message })
  if (!Array.isArray(items) || items.length === 0) throw bad('Shporta është bosh.')
  if (items.length > MAX_LINES) throw bad(`Një porosi mund të ketë më së shumti ${MAX_LINES} produkte të ndryshme.`)
  const quantities = new Map()
  for (const item of items) {
    const { variant_id: id, quantity } = item ?? {}
    if (!Number.isSafeInteger(id) || id < 1) throw bad('Një produkt në shportë nuk është i vlefshëm.')
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      throw bad(`Sasia duhet të jetë numër i plotë nga 1 deri në ${MAX_QUANTITY}.`)
    }
    quantities.set(id, (quantities.get(id) ?? 0) + quantity)
  }
  return quantities
}

function priceLines(shop, quantities) {
  const lines = []
  const unavailable = []
  const short = []
  for (const [variantId, quantity] of quantities) {
    const v = variantInShop.get(variantId, shop.id)
    if (!v) {
      unavailable.push({ variant_id: variantId, available: 0 })
      continue
    }
    const line = {
      variant_id: v.id,
      product_id: v.product_id,
      product_name: v.product_name,
      variant_label: [v.size, v.color].filter(Boolean).join(' · ') || null,
      unit_price: v.unit_price,
      quantity,
      line_total: v.unit_price * quantity,
      stock: v.stock,
    }
    if (v.stock < quantity) short.push(line)
    lines.push(line)
  }
  if (unavailable.length) {
    throw ruleBroken('PRODUCT_UNAVAILABLE', 'Një produkt në shportë nuk shitet më në këtë dyqan.', { items: unavailable })
  }
  if (short.length) throw outOfStock(short)
  return lines
}

/** Rule 3: a customer cannot order more than the available stock. */
export function outOfStock(lines) {
  const parts = lines.map((l) => {
    const name = l.variant_label ? `${l.product_name} (${l.variant_label})` : l.product_name
    return l.stock === 0 ? `${name}: s’ka më` : `${name}: kanë mbetur ${l.stock}`
  })
  return ruleBroken('OUT_OF_STOCK', `Nuk ka aq në stok. ${parts.join('; ')}.`, {
    items: lines.map((l) => ({ variant_id: l.variant_id, available: l.stock })),
  })
}

// "prishtine" finds "Prishtinë": capital letters and ë/ç do not matter.
const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()

/** Rule 8: the city's price, or the "other cities" price, or free from the threshold. */
function priceDelivery(shop, city, subtotal) {
  const listed = citiesFor(shop).find((c) => plain(c.city) === plain(city))
  const free = shop.free_delivery_threshold !== null && subtotal >= shop.free_delivery_threshold
  return {
    city: listed?.city ?? city,
    delivery_price: free ? 0 : (listed?.price ?? shop.other_cities_delivery_price),
  }
}

/** Rule 9: active, inside its dates, under its limit, above its minimum, never more than the subtotal. */
function applyCoupon(shop, code, subtotal) {
  const coupon = couponByCode.get(shop.id, code)
  const no = (reason, message) => ruleBroken(`COUPON_${reason}`, message)
  if (!coupon || !coupon.is_active) throw no('INVALID', 'Ky kupon nuk vlen në këtë dyqan.')
  if (coupon.starts_at && !isPast(coupon.starts_at)) throw no('NOT_STARTED', 'Ky kupon ende nuk ka filluar.')
  if (isPast(coupon.expires_at)) throw no('EXPIRED', 'Ky kupon ka skaduar.')
  if (coupon.usage_limit !== null && coupon.used_count >= coupon.usage_limit) {
    throw no('USED_UP', 'Ky kupon është përdorur deri në fund.')
  }
  if (subtotal < coupon.min_order_total) {
    throw no('MINIMUM', `Ky kupon vlen për porosi nga ${formatMoney(coupon.min_order_total, shop.currency)} e lart.`)
  }
  const discount =
    coupon.discount_type === 'percent'
      ? Math.floor((subtotal * coupon.discount_value) / 100)
      : coupon.discount_value
  return { coupon, discount: Math.min(discount, subtotal) }
}

export function formatMoney(minor, currency) {
  const amount = minor % 100 === 0 ? String(minor / 100) : (minor / 100).toFixed(2).replace('.', ',')
  return currency === 'EUR' ? `${amount} €` : `${amount} den`
}

/**
 * The full price of an order, from the database only. Throws 409 when a rule says no.
 * Without a city there is no delivery price yet, so delivery_price and total are null.
 */
export function priceOrder(shop, { quantities, city, couponCode }) {
  if (!isOpen(shop)) throw ruleBroken('SHOP_CLOSED', `${shop.name} është mbyllur përkohësisht. Provo më vonë.`)
  const lines = priceLines(shop, quantities)
  const subtotal = lines.reduce((sum, l) => sum + l.line_total, 0)
  const { coupon, discount } = couponCode
    ? applyCoupon(shop, couponCode, subtotal)
    : { coupon: null, discount: 0 }
  const delivery = city ? priceDelivery(shop, city, subtotal) : { city: null, delivery_price: null }
  return {
    lines,
    coupon,
    subtotal,
    discount,
    ...delivery,
    total: city ? subtotal + delivery.delivery_price - discount : null,
  }
}
