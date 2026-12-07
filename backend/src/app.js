import express from 'express'
import { aiTestRouter } from './ai-test.js'
import { allow, EVERYONE, publicAuthRouter, requireSession, sameSiteOnly } from './auth.js'
import { db } from './db.js'
import { errorHandler, notFound } from './errors.js'
import {
  confirmOrder,
  createOrder,
  getMyOrder,
  getShopOrder,
  listMyOrders,
  listShopOrders,
} from './orders.js'
import { getShop, quote } from './shops.js'

export const app = express()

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

// Public: sign up, sign in, sign out. After requireSession, nothing under /api works signed out.
app.use('/api', sameSiteOnly)
app.use('/api/auth', publicAuthRouter)
app.use('/api', requireSession)

// Every endpoint, with the roles that may call it. Same table as in docs/flow-1.md.
export const endpoints = [
  ['get', '/api/me', EVERYONE, (req, res) => res.json({ user: req.user })],

  ['get', '/api/shops/:slug', ['customer'], getShop],
  ['post', '/api/shops/:slug/quote', ['customer'], quote],
  ['post', '/api/shops/:slug/orders', ['customer'], createOrder],
  ['get', '/api/orders', ['customer'], listMyOrders],
  ['get', '/api/orders/:id', ['customer'], getMyOrder],

  ['get', '/api/shop/orders', ['owner', 'staff'], listShopOrders],
  ['get', '/api/shop/orders/:id', ['owner', 'staff'], getShopOrder],
  ['post', '/api/shop/orders/:id/confirm', ['owner', 'staff'], confirmOrder],
]
for (const [method, path, roles, handler] of endpoints) app[method](path, allow(...roles), handler)

// Internal model test page (see src/ai-test.js). Not a shop feature.
app.use('/api/ai-test', allow('admin'), aiTestRouter)

app.use((req, res, next) => next(notFound()))
app.use(errorHandler)
