// The shop as a customer sees it: catalogue and price quote (flow 1, steps 2-4).
import { db } from './db.js'
import { invalidFields } from './errors.js'
import { citiesFor, findShop, isOpen, priceOrder, readItems } from './pricing.js'

const categoriesOfShop = db.prepare(
  'SELECT id, name_sq AS name FROM categories WHERE shop_id = ? ORDER BY sort_order, id',
)
const productsOfShop = db.prepare(
  `SELECT id, category_id, name_sq AS name, description_sq AS description,
          (SELECT url FROM product_images i WHERE i.product_id = p.id ORDER BY sort_order, id LIMIT 1) AS image
     FROM products p WHERE shop_id = ? AND is_active = 1 ORDER BY id`,
)
const variantsOfShop = db.prepare(
  `SELECT v.id, v.product_id, v.size, v.color, v.stock, COALESCE(v.price, p.price) AS price
     FROM product_variants v JOIN products p ON p.id = v.product_id
    WHERE p.shop_id = ? AND p.is_active = 1 ORDER BY v.id`,
)

// Only what a customer may see. Never orders, phones, coupons, Telegram or billing dates.
export function getShop(req, res) {
  const shop = findShop(req.params.slug)
  const info = { slug: shop.slug, name: shop.name, logo_url: shop.logo_url, currency: shop.currency, is_open: isOpen(shop) }
  if (!info.is_open) return res.json({ shop: info, categories: [], products: [], cities: [] })

  const variants = variantsOfShop.all(shop.id)
  res.json({
    shop: {
      ...info,
      other_cities_delivery_price: shop.other_cities_delivery_price,
      free_delivery_threshold: shop.free_delivery_threshold,
    },
    categories: categoriesOfShop.all(shop.id),
    products: productsOfShop
      .all(shop.id)
      .map((p) => ({ ...p, variants: variants.filter((v) => v.product_id === p.id) })),
    cities: citiesFor(shop),
  })
}

/** Optional: undefined, null and '' all mean "no coupon". One text field, so one coupon per order (rule 9). */
export function readCoupon(value) {
  if (value === undefined || value === null) return null
  if (typeof value !== 'string' || value.trim().length > 40) {
    throw invalidFields({ coupon: 'Kuponi nuk është i vlefshëm.' })
  }
  return value.trim() || null
}

/** The exact price of a cart. Saves nothing. */
export function quote(req, res) {
  const shop = findShop(req.params.slug)
  const quantities = readItems(req.body?.items)
  const couponCode = readCoupon(req.body?.coupon)
  const city = req.body?.city ?? ''
  if (typeof city !== 'string' || city.trim().length > 60) throw invalidFields({ city: 'Shkruaj qytetin.' })

  const { coupon, ...price } = priceOrder(shop, { quantities, city: city.trim(), couponCode })
  res.json({ ...price, coupon: coupon?.code ?? null, currency: shop.currency })
}
