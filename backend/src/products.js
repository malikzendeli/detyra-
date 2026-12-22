// Products of my shop (flow 3, step 5): owner and staff. Price and stock come only from the form,
// never from the AI. A product is never deleted, only hidden (is_active = 0): old orders point to it.
import { db, transaction } from './db.js'
import { invalidFields, notFound } from './errors.js'
import { myShop } from './seller.js'
import { removeImage, saveImage } from './uploads.js'

const MAX_PRICE = 10_000_000 // 100 000 € or den in minor units
const MAX_STOCK = 99_999
const ROLES = ['owner', 'staff']

const productsOfShop = db.prepare(
  `SELECT id, name_sq, name_mk, name_en, description_sq, description_mk, description_en, price, is_active, updated_at,
          (SELECT url FROM product_images i WHERE i.product_id = p.id ORDER BY sort_order, id LIMIT 1) AS image
     FROM products p WHERE shop_id = ? ORDER BY is_active DESC, id DESC`,
)
const variantsOfShop = db.prepare(
  `SELECT v.id, v.product_id, v.size, v.color, v.stock, v.price
     FROM product_variants v JOIN products p ON p.id = v.product_id WHERE p.shop_id = ? ORDER BY v.id`,
)
const productInShop = db.prepare('SELECT * FROM products WHERE id = ? AND shop_id = ?')

function productsOf(shopId) {
  const variants = variantsOfShop.all(shopId)
  return productsOfShop.all(shopId).map((p) => ({
    ...p,
    is_active: Boolean(p.is_active),
    variants: variants.filter((v) => v.product_id === p.id).map(({ product_id, ...v }) => v),
  }))
}

const one = (shopId, id) => productsOf(shopId).find((p) => p.id === id)

function readProductId(value) {
  if (!/^[1-9]\d{0,14}$/.test(value)) throw notFound('Ky produkt nuk u gjet.')
  return Number(value)
}

function findProduct(shopId, value) {
  const product = productInShop.get(readProductId(value), shopId)
  if (!product) throw notFound('Ky produkt nuk u gjet.')
  return product
}

const TEXTS = [
  ['name_sq', 2, 80, 'Shkruaj emrin e produktit (2–80 shkronja).'],
  ['name_mk', 0, 80, 'Emri mund të ketë më së shumti 80 shkronja.'],
  ['name_en', 0, 80, 'Emri mund të ketë më së shumti 80 shkronja.'],
  ['description_sq', 0, 1000, 'Përshkrimi mund të ketë më së shumti 1000 shkronja.'],
  ['description_mk', 0, 1000, 'Përshkrimi mund të ketë më së shumti 1000 shkronja.'],
  ['description_en', 0, 1000, 'Përshkrimi mund të ketë më së shumti 1000 shkronja.'],
]

/** Only the fields that were sent; with `creating`, the required ones too. */
function readProduct(body, { creating }) {
  const fields = {}
  const out = {}
  for (const [name, min, max, message] of TEXTS) {
    if (body[name] === undefined && !creating) continue
    const value = typeof body[name] === 'string' ? body[name].trim() : body[name] == null ? '' : null
    if (value === null || value.length < min || value.length > max) fields[name] = message
    else out[name] = value || (name === 'name_sq' ? value : null)
  }
  if (body.price !== undefined || creating) {
    if (!Number.isSafeInteger(body.price) || body.price < 1 || body.price > MAX_PRICE) fields.price = 'Shkruaj çmimin, p.sh. 12,50.'
    else out.price = body.price
  }
  if (creating) {
    if (!Number.isInteger(body.stock) || body.stock < 0 || body.stock > MAX_STOCK) fields.stock = 'Shkruaj sa copë ke (0 ose më shumë).'
    else out.stock = body.stock
  }
  if (body.is_active !== undefined && !creating) {
    if (typeof body.is_active !== 'boolean') fields.is_active = 'Duhet të jetë po ose jo.'
    else out.is_active = body.is_active ? 1 : 0
  }
  if (body.variants !== undefined && !creating) {
    if (!Array.isArray(body.variants) || body.variants.length > 50) fields.variants = 'Llojet nuk janë të vlefshme.'
    else {
      out.variants = body.variants.map((v, i) => {
        if (!Number.isSafeInteger(v?.id) || !Number.isInteger(v?.stock) || v.stock < 0 || v.stock > MAX_STOCK) {
          fields[`variants.${i}.stock`] = 'Shkruaj sa copë ke (0 ose më shumë).'
        }
        return { id: v?.id, stock: v?.stock }
      })
    }
  }
  if (Object.keys(fields).length) throw invalidFields(fields)
  return out
}

// ---------- Routes ----------

export function listProducts(req, res) {
  const shop = myShop(req, ROLES)
  res.json({ products: productsOf(shop.id), currency: shop.currency })
}

const insertProduct = db.prepare(
  `INSERT INTO products (shop_id, name_sq, name_mk, name_en, description_sq, description_mk, description_en, price)
   VALUES (:shop_id, :name_sq, :name_mk, :name_en, :description_sq, :description_mk, :description_en, :price)`,
)
const insertVariant = db.prepare('INSERT INTO product_variants (product_id, stock) VALUES (?, ?)')

export function createProduct(req, res) {
  const shop = myShop(req, ROLES)
  const { stock, ...product } = readProduct(req.body ?? {}, { creating: true })
  const id = transaction(() => {
    const productId = Number(insertProduct.run({ shop_id: shop.id, ...product }).lastInsertRowid)
    insertVariant.run(productId, stock) // every product has at least one variant: stock lives there
    return productId
  })
  res.status(201).json({ product: one(shop.id, id) })
}

const variantOfProduct = db.prepare('UPDATE product_variants SET stock = ? WHERE id = ? AND product_id = ?')

export function updateProduct(req, res) {
  const shop = myShop(req, ROLES)
  const product = findProduct(shop.id, req.params.id)
  const { variants, ...columns } = readProduct(req.body ?? {}, { creating: false })
  transaction(() => {
    const keys = Object.keys(columns)
    if (keys.length) {
      db.prepare(
        `UPDATE products SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE id = ?`,
      ).run(...Object.values(columns), product.id)
    }
    for (const v of variants ?? []) {
      // The product id is in the WHERE: a variant of another product (or shop) is simply not found.
      if (variantOfProduct.run(v.stock, v.id, product.id).changes !== 1) throw notFound('Ky lloj produkti nuk u gjet.')
    }
  })
  res.json({ product: one(shop.id, product.id) })
}

const imagesOf = db.prepare('SELECT url FROM product_images WHERE product_id = ?')
const deleteImages = db.prepare('DELETE FROM product_images WHERE product_id = ?')
const insertImage = db.prepare('INSERT INTO product_images (product_id, url, sort_order) VALUES (?, ?, 0)')

/** One photo per product in v1: a new one replaces the old one. */
export function uploadPhoto(req, res) {
  const shop = myShop(req, ROLES)
  const product = findProduct(shop.id, req.params.id)
  const url = saveImage(req)
  const old = imagesOf.all(product.id)
  transaction(() => {
    deleteImages.run(product.id)
    insertImage.run(product.id, url)
  })
  for (const { url: oldUrl } of old) removeImage(oldUrl)
  res.json({ product: one(shop.id, product.id) })
}
