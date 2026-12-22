// Flow 3: a seller opens their shop. The address, a draft shop, settings and delivery, the logo,
// Telegram, publishing. Products are in products.js. docs/flow-3.md.
//
// "Own shop only" is part of every query: the shop is looked up together with the caller's
// membership, so the address of someone else's shop answers 404, exactly like one that does not exist.
import { randomBytes } from 'node:crypto'
import { aiStatus } from './ai-describe.js'
import { db, transaction } from './db.js'
import * as emails from './emails.js'
import { ApiError, invalidFields, notFound, ruleBroken } from './errors.js'
import { cleanPhone } from './orders.js'
import { APP_URL } from './paths.js'
import { botUsername, sendTelegram, startMessages, telegramConfigured } from './telegram.js'
import { removeImage, saveImage } from './uploads.js'

const TRIAL_DAYS = 14 // rule 11
const LINK_MINUTES = 30
const MAX_MONEY = 10_000_000 // 100 000 € or den, in minor units: more is a typo
const MAX_CITIES = 60
const CURRENCY = { XK: 'EUR', MK: 'MKD' } // rule 10: from the country, never from the browser
// Default "other cities" price for a new shop: 3 € in Kosovo, 150 den in North Macedonia.
const DEFAULT_OTHER_CITIES = { XK: 300, MK: 15000 }

// Words that would clash with our own pages or look official as name.tezga.shop.
const RESERVED = new Set(
  'www api app admin paneli panel tezga shop dyqan dyqani help ndihme support mail email static uploads assets cdn blog status test kycu regjistrohu porosite hap-dyqan'.split(' '),
)

// ---------- The shop's address (rule 14) ----------

/** Why this address cannot be used, or null when it is fine. Does not look at the database. */
function addressProblem(slug) {
  if (typeof slug !== 'string' || slug.length < 3 || slug.length > 30) return 'Adresa duhet të ketë 3–30 shenja.'
  if (!/^[a-z0-9-]+$/.test(slug)) return 'Vetëm shkronja pa shenja (a–z), numra dhe vizë (-).'
  if (slug.startsWith('-') || slug.endsWith('-') || slug.includes('--')) return 'Viza s’mund të jetë në fillim, në fund ose dy herë rresht.'
  if (RESERVED.has(slug)) return 'Kjo adresë është e rezervuar. Zgjidh një tjetër.'
  return null
}

const slugTaken = db.prepare('SELECT 1 FROM shops WHERE slug = ?')

export function checkAddress(req, res) {
  const slug = String(req.params.slug).toLowerCase()
  const problem = addressProblem(slug) ?? (slugTaken.get(slug) ? 'Kjo adresë është e zënë. Provo një tjetër.' : null)
  res.json({ slug, available: !problem, reason: problem })
}

// ---------- A new draft shop (flow 3, step 2) ----------

const insertShop = db.prepare(
  `INSERT INTO shops (slug, name, country, currency, phone, status, other_cities_delivery_price)
   VALUES (?, ?, ?, ?, ?, 'draft', ?)`,
)
const insertOwner = db.prepare("INSERT INTO shop_members (shop_id, user_id, role) VALUES (?, ?, 'owner')")

function text(body, name, min, max, message, fields) {
  const value = typeof body?.[name] === 'string' ? body[name].trim().replace(/\s+/g, ' ') : ''
  if (value.length < min || value.length > max) fields[name] = message
  return value
}

export function createShop(req, res) {
  const body = req.body ?? {}
  const fields = {}
  const name = text(body, 'name', 2, 60, 'Shkruaj emrin e dyqanit (2–60 shkronja).', fields)
  const slug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : ''
  const slugProblem = addressProblem(slug)
  if (slugProblem) fields.slug = slugProblem
  if (!CURRENCY[body.country]) fields.country = 'Zgjidh Kosovën ose Maqedoninë e Veriut.'
  const phone = cleanPhone(body.phone)
  if (!phone) fields.phone = 'Shkruaj numrin e dyqanit: +383 ose +389, p.sh. +383 44 123 456.'
  if (Object.keys(fields).length) throw invalidFields(fields)

  // The caller is a customer (the role check in app.js), so they have no shop yet. From now on they are its owner.
  const shopId = transaction(() => {
    if (slugTaken.get(slug)) throw ruleBroken('SLUG_TAKEN', 'Kjo adresë është e zënë. Provo një tjetër.', { fields: { slug: 'E zënë.' } })
    const id = Number(insertShop.run(slug, name, body.country, CURRENCY[body.country], phone, DEFAULT_OTHER_CITIES[body.country]).lastInsertRowid)
    insertOwner.run(id, req.user.id)
    return id
  })
  res.status(201).json({ shop: settingsOf(shopById.get(shopId), req.user.id) })
}

// ---------- Settings of my own shop (owner) ----------

const shopById = db.prepare('SELECT * FROM shops WHERE id = ?')
const myShopBySlug = db.prepare(
  `SELECT s.* FROM shops s JOIN shop_members m ON m.shop_id = s.id
    WHERE s.slug = ? AND m.user_id = ? AND m.role IN (SELECT value FROM json_each(?))`,
)

/** The caller's shop with this address, if they have one of these roles in it. Otherwise 404. */
export function myShop(req, roles) {
  const shop = myShopBySlug.get(String(req.params.slug).toLowerCase(), req.user.id, JSON.stringify(roles))
  if (!shop) throw notFound('Ky dyqan nuk u gjet te dyqanet e tua.')
  return shop
}

const citiesOf = db.prepare('SELECT city, price FROM delivery_prices WHERE shop_id = ? ORDER BY city')
const stockedProducts = db.prepare(
  `SELECT COUNT(DISTINCT p.id) AS n FROM products p JOIN product_variants v ON v.product_id = p.id
    WHERE p.shop_id = ? AND p.is_active = 1 AND v.stock > 0`,
)
const emailVerified = db.prepare('SELECT email_verified FROM users WHERE id = ?')

function settingsOf(shop, userId) {
  const cities = citiesOf.all(shop.id)
  const telegramLinked = Boolean(shop.telegram_chat_id)
  return {
    slug: shop.slug,
    name: shop.name,
    country: shop.country,
    currency: shop.currency,
    phone: shop.phone,
    logo_url: shop.logo_url,
    status: shop.status,
    published_at: shop.published_at,
    trial_ends_at: shop.trial_ends_at,
    other_cities_delivery_price: shop.other_cities_delivery_price,
    free_delivery_threshold: shop.free_delivery_threshold,
    cities,
    link: `${APP_URL}/d/${shop.slug}`,
    address: `${shop.slug}.tezga.shop`,
    telegram: { available: telegramConfigured(), linked: telegramLinked },
    ai: aiStatus(),
    // What the wizard shows as done. Only email + a product in stock are needed to publish.
    checklist: {
      email_verified: Boolean(emailVerified.get(userId)?.email_verified),
      logo: Boolean(shop.logo_url),
      delivery: cities.length > 0,
      products: stockedProducts.get(shop.id).n > 0,
      telegram: telegramLinked,
      published: shop.status !== 'draft',
    },
  }
}

export function getMyShop(req, res) {
  res.json({ shop: settingsOf(myShop(req, ['owner']), req.user.id) })
}

const plainCity = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const isMoney = (v) => Number.isSafeInteger(v) && v >= 0 && v <= MAX_MONEY

function readSettings(body) {
  const fields = {}
  const out = {}
  if (body.name !== undefined) out.name = text(body, 'name', 2, 60, 'Shkruaj emrin e dyqanit (2–60 shkronja).', fields)
  if (body.phone !== undefined) {
    out.phone = cleanPhone(body.phone)
    if (!out.phone) fields.phone = 'Shkruaj numrin e dyqanit: +383 ose +389.'
  }
  if (body.other_cities_delivery_price !== undefined) {
    out.other_cities_delivery_price = body.other_cities_delivery_price
    if (!isMoney(out.other_cities_delivery_price)) fields.other_cities_delivery_price = 'Shkruaj një çmim (0 ose më shumë).'
  }
  if (body.free_delivery_threshold !== undefined) {
    out.free_delivery_threshold = body.free_delivery_threshold
    if (out.free_delivery_threshold !== null && !isMoney(out.free_delivery_threshold)) {
      fields.free_delivery_threshold = 'Shkruaj një shumë, ose lëre bosh nëse dërgesa s’është kurrë falas.'
    }
  }
  if (body.cities !== undefined) {
    if (!Array.isArray(body.cities) || body.cities.length > MAX_CITIES) {
      fields.cities = `Deri në ${MAX_CITIES} qytete.`
    } else {
      const seen = new Set()
      out.cities = body.cities.map((c, i) => {
        const city = typeof c?.city === 'string' ? c.city.trim().replace(/\s+/g, ' ') : ''
        if (city.length < 2 || city.length > 60) fields[`cities.${i}.city`] = 'Shkruaj emrin e qytetit.'
        else if (seen.has(plainCity(city))) fields[`cities.${i}.city`] = 'Ky qytet është dy herë.'
        seen.add(plainCity(city))
        if (!isMoney(c?.price)) fields[`cities.${i}.price`] = 'Shkruaj një çmim (0 ose më shumë).'
        return { city, price: c?.price }
      })
    }
  }
  if (Object.keys(fields).length) throw invalidFields(fields)
  return out
}

const deleteCities = db.prepare('DELETE FROM delivery_prices WHERE shop_id = ?')
const insertCity = db.prepare('INSERT INTO delivery_prices (shop_id, city, price) VALUES (?, ?, ?)')

export function updateMyShop(req, res) {
  const shop = myShop(req, ['owner'])
  const { cities, ...columns } = readSettings(req.body ?? {})
  transaction(() => {
    const keys = Object.keys(columns)
    if (keys.length) {
      db.prepare(`UPDATE shops SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).run(...Object.values(columns), shop.id)
    }
    if (cities) {
      deleteCities.run(shop.id)
      for (const c of cities) insertCity.run(shop.id, c.city, c.price)
    }
  })
  res.json({ shop: settingsOf(shopById.get(shop.id), req.user.id) })
}

const setLogo = db.prepare('UPDATE shops SET logo_url = ? WHERE id = ?')

export function uploadLogo(req, res) {
  const shop = myShop(req, ['owner'])
  const url = saveImage(req)
  setLogo.run(url, shop.id)
  removeImage(shop.logo_url)
  res.json({ shop: settingsOf(shopById.get(shop.id), req.user.id) })
}

// ---------- Telegram (flow 3, step 6) ----------

const setLinkCode = db.prepare('UPDATE shops SET telegram_link_code = ?, telegram_link_expires_at = ? WHERE id = ?')
const linkByCode = db.prepare(
  `UPDATE shops SET telegram_chat_id = ?, telegram_link_code = NULL, telegram_link_expires_at = NULL
    WHERE telegram_link_code = ? AND telegram_link_expires_at > strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
    RETURNING name`,
)

function telegramOff() {
  return new ApiError(503, 'TELEGRAM_OFF', 'Telegram nuk është lidhur në këtë server. Kaloje këtë hap: porositë të vijnë me email.')
}

export async function startTelegramLink(req, res) {
  const shop = myShop(req, ['owner'])
  if (!telegramConfigured()) throw telegramOff()
  const code = randomBytes(12).toString('base64url')
  const expires = new Date(Date.now() + LINK_MINUTES * 60_000).toISOString().replace(/\.\d{3}Z$/, 'Z')
  let bot
  try {
    bot = await botUsername()
  } catch (err) {
    console.error('telegram getMe:', err.message)
    throw new ApiError(503, 'TELEGRAM_DOWN', 'Telegram s’u përgjigj. Provo prapë pas pak.')
  }
  setLinkCode.run(code, expires, shop.id)
  res.json({ url: `https://t.me/${bot}?start=${code}`, expires_at: expires })
}

export async function checkTelegramLink(req, res) {
  const shop = myShop(req, ['owner'])
  if (!telegramConfigured()) throw telegramOff()
  let messages
  try {
    messages = await startMessages()
  } catch (err) {
    console.error('telegram getUpdates:', err.message)
    throw new ApiError(503, 'TELEGRAM_DOWN', 'Telegram s’u përgjigj. Provo prapë pas pak.')
  }
  // Every Start that arrived links its own shop, also those of other owners who are linking right now.
  for (const { code, chatId } of messages) {
    const linked = linkByCode.get(chatId, code)
    if (linked) await sendTelegram(chatId, emails.telegram.linked(linked.name))
  }
  const now = shopById.get(shop.id)
  if (!now.telegram_chat_id || now.telegram_link_code) {
    throw ruleBroken('NOT_YET', 'Ende s’kemi marrë mesazhin. Hape lidhjen, shtyp Start te bot-i, pastaj provo prapë.')
  }
  res.json({ shop: settingsOf(now, req.user.id) })
}

// ---------- Publish (flow 3, step 7) ----------

const publishDraft = db.prepare(
  `UPDATE shops SET status = 'trial', published_at = ?, trial_ends_at = ? WHERE id = ? AND status = 'draft'`,
)

export function publishShop(req, res) {
  const shop = myShop(req, ['owner'])
  if (shop.status !== 'draft') throw ruleBroken('ALREADY_PUBLISHED', 'Dyqani është publikuar tashmë.')
  if (!emailVerified.get(req.user.id)?.email_verified) {
    throw ruleBroken('EMAIL_NOT_VERIFIED', 'Konfirmo email-in tënd së pari: shtyp lidhjen që të dërguam. S’të erdhi? Dërgoje prapë.')
  }
  if (stockedProducts.get(shop.id).n === 0) {
    throw ruleBroken('NO_PRODUCTS', 'Shto të paktën një produkt me stok, që klientët të kenë çfarë të porosisin.')
  }
  const now = new Date()
  const iso = (d) => d.toISOString().replace(/\.\d{3}Z$/, 'Z')
  const { changes } = publishDraft.run(iso(now), iso(new Date(now.getTime() + TRIAL_DAYS * 86_400_000)), shop.id)
  if (changes !== 1) throw ruleBroken('ALREADY_PUBLISHED', 'Dyqani është publikuar tashmë.')
  res.json({ shop: settingsOf(shopById.get(shop.id), req.user.id) })
}
