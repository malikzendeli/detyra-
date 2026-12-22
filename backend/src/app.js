import express from 'express'
import { describeProduct } from './ai-describe.js'
import { aiTestRouter } from './ai-test.js'
import { allow, EVERYONE, publicAuthRouter, requireSession, resendVerification, sameSiteOnly } from './auth.js'
import { db } from './db.js'
import { errorHandler, notFound } from './errors.js'
import { cancelMyOrder, shopMove } from './order-flow.js'
import {
  confirmOrder,
  createOrder,
  getMyOrder,
  getShopOrder,
  listMyOrders,
  listShopOrders,
} from './orders.js'
import { createProduct, listProducts, updateProduct, uploadPhoto } from './products.js'
import {
  checkAddress,
  checkTelegramLink,
  createShop,
  getMyShop,
  myShop,
  publishShop,
  startTelegramLink,
  updateMyShop,
  uploadLogo,
} from './seller.js'
import { getShop, quote } from './shops.js'
import { imageBody, serveUploads } from './uploads.js'

export const app = express()

app.disable('x-powered-by')
app.use(express.json())

// Health check: the server is up and the database answers.
app.get('/health', (req, res) => {
  try {
    db.prepare('SELECT 1').get()
    const { count } = db
      .prepare(
        "SELECT COUNT(*) AS count FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name != 'schema_migrations'",
      )
      .get()
    res.json({ status: 'ok', database: 'ok', tables: count })
  } catch (err) {
    console.error('health:', err)
    res.status(503).json({ status: 'error', database: 'unreachable' })
  }
})

// Logos and product photos: public and read-only, like the catalogue they belong to.
app.use('/uploads', serveUploads, (req, res, next) => next(notFound()))

// Public: sign up, sign in, sign out, the email link. After requireSession, nothing under /api works signed out.
app.use('/api', sameSiteOnly)
app.use('/api/auth', publicAuthRouter)
app.use('/api', requireSession)

const STAFF = ['owner', 'staff']
// The AI route is opened only for a member of this shop (404 otherwise), before any call is made.
const describeInMyShop = (req, res) => {
  myShop(req, STAFF)
  return describeProduct(req, res)
}

// Every endpoint, with the roles that may call it. The same tables as in docs/flow-1.md, flow-2.md, flow-3.md.
export const endpoints = [
  ['get', '/api/me', EVERYONE, (req, res) => res.json({ user: req.user })],
  ['post', '/api/me/verify-email', EVERYONE, resendVerification],

  // Flow 1: the customer orders
  ['get', '/api/shops/:slug', ['customer'], getShop],
  ['post', '/api/shops/:slug/quote', ['customer'], quote],
  ['post', '/api/shops/:slug/orders', ['customer'], createOrder],
  ['get', '/api/orders', ['customer'], listMyOrders],
  ['get', '/api/orders/:id', ['customer'], getMyOrder],
  ['post', '/api/orders/:id/cancel', ['customer'], cancelMyOrder],

  // Flows 1 and 2: the shop handles the order
  ['get', '/api/shop/orders', STAFF, listShopOrders],
  ['get', '/api/shop/orders/:id', STAFF, getShopOrder],
  ['post', '/api/shop/orders/:id/confirm', STAFF, confirmOrder],
  ['post', '/api/shop/orders/:id/cancel', STAFF, shopMove('cancel')],
  ['post', '/api/shop/orders/:id/ship', STAFF, shopMove('ship')],
  ['post', '/api/shop/orders/:id/complete', STAFF, shopMove('complete')],
  ['post', '/api/shop/orders/:id/return', STAFF, shopMove('return')],

  // Flow 3: a seller opens their shop
  ['get', '/api/shop-address/:slug', ['customer'], checkAddress],
  ['post', '/api/my-shops', ['customer'], createShop],
  ['get', '/api/my-shops/:slug', ['owner'], getMyShop],
  ['put', '/api/my-shops/:slug', ['owner'], updateMyShop],
  ['post', '/api/my-shops/:slug/logo', ['owner'], [imageBody, uploadLogo]],
  ['post', '/api/my-shops/:slug/telegram', ['owner'], startTelegramLink],
  ['post', '/api/my-shops/:slug/telegram/check', ['owner'], checkTelegramLink],
  ['post', '/api/my-shops/:slug/publish', ['owner'], publishShop],
  ['get', '/api/my-shops/:slug/products', STAFF, listProducts],
  ['post', '/api/my-shops/:slug/products', STAFF, createProduct],
  ['post', '/api/my-shops/:slug/products/describe', STAFF, describeInMyShop],
  ['patch', '/api/my-shops/:slug/products/:id', STAFF, updateProduct],
  ['post', '/api/my-shops/:slug/products/:id/photo', STAFF, [imageBody, uploadPhoto]],
]
for (const [method, path, roles, handler] of endpoints) app[method](path, allow(...roles), handler)

// Internal model test page (see src/ai-test.js). Not a shop feature.
app.use('/api/ai-test', allow('admin'), aiTestRouter)

app.use((req, res, next) => next(notFound()))
app.use(errorHandler)

/** Every route the server answers, as "METHOD /path": the table above plus the routers. For the test that checks each has tests. */
export function allRoutes() {
  const fromRouter = (prefix, router) =>
    router.stack
      .filter((layer) => layer.route)
      .flatMap((layer) => Object.keys(layer.route.methods).map((m) => `${m.toUpperCase()} ${prefix}${layer.route.path}`))
  return [
    'GET /health',
    'GET /uploads/:file',
    ...fromRouter('/api/auth', publicAuthRouter),
    ...endpoints.map(([method, path]) => `${method.toUpperCase()} ${path}`),
    ...fromRouter('/api/ai-test', aiTestRouter),
  ]
}
