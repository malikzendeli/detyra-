// Flow 1: catalogue, quote, order, my orders, the shop's orders, confirm. docs/flow-1.md.
import assert from 'node:assert/strict'
import { as, call, ctx, mailTo, newCustomer, placeScarfOrder, refuses, scarfStock, works } from '../helpers.js'

const scarf = () => ctx.db.prepare("SELECT id FROM product_variants WHERE sku = 'SHALL'").get().id

works('GET /api/shops/:slug', 'the public catalogue: products with variants, cities, no orders or coupons', async () => {
  const res = await call('GET', '/api/shops/butiku-era', { cookie: await as('klienti') })
  assert.equal(res.status, 200)
  assert.equal(res.body.shop.currency, 'EUR')
  assert.ok(res.body.products.some((p) => p.name === 'Shall' && p.variants.length === 1 && 'image' in p))
  assert.ok(res.body.cities.length >= 5)
  assert.equal(JSON.stringify(res.body).includes('ERA10'), false) // coupon codes are not shown
})

refuses('GET /api/shops/:slug', 'an owner (403), a draft shop and one that does not exist (404)', async () => {
  assert.equal((await call('GET', '/api/shops/butiku-era', { cookie: await as('pronari') })).status, 403)
  assert.equal((await call('GET', '/api/shops/nuk-ekziston', { cookie: await as('klienti') })).status, 404)
  ctx.db.prepare("INSERT INTO shops (slug, name, country, currency) VALUES ('ende-draft', 'Draft', 'XK', 'EUR')").run()
  assert.equal((await call('GET', '/api/shops/ende-draft', { cookie: await as('klienti') })).status, 404)
})

works('POST /api/shops/:slug/quote', 'prices from the database, coupon and city delivery', async () => {
  const res = await call('POST', '/api/shops/butiku-era/quote', {
    cookie: await as('klienti'),
    body: { items: [{ variant_id: scarf(), quantity: 3, unit_price: 1 }], coupon: 'ERA10', city: 'pejë' },
  })
  assert.equal(res.status, 200)
  assert.equal(res.body.subtotal, 2850) // 3 × 9.50 €, whatever price the browser sends
  assert.equal(res.body.discount, 285)
  assert.equal(res.body.delivery_price, 200)
  assert.equal(res.body.total, 2765)
})

refuses('POST /api/shops/:slug/quote', 'an empty cart (400), an expired coupon (409), a closed shop (409)', async () => {
  const cookie = await as('klienti')
  assert.equal((await call('POST', '/api/shops/butiku-era/quote', { cookie, body: { items: [] } })).status, 400)
  const expired = await call('POST', '/api/shops/butiku-era/quote', {
    cookie, body: { items: [{ variant_id: scarf(), quantity: 1 }], coupon: 'VERA2025' },
  })
  assert.equal(expired.status, 409)
  assert.equal(expired.body.code, 'COUPON_EXPIRED')
  const closed = await call('POST', '/api/shops/lumi-sport/quote', { cookie, body: { items: [{ variant_id: 1, quantity: 1 }] } })
  assert.equal(closed.status, 409)
  assert.equal(closed.body.code, 'SHOP_CLOSED')
})

works('POST /api/shops/:slug/orders', 'saves the order, takes the stock, emails the customer and the shop', async () => {
  const customer = await newCustomer('Besa Morina')
  const since = ctx.sentMail.length
  const before = scarfStock()
  const order = await placeScarfOrder(customer.cookie)
  assert.equal(order.status, 'new')
  assert.match(order.number, /^TZ-\d+$/)
  assert.equal(scarfStock(), before - 1)
  assert.equal(ctx.db.prepare('SELECT email FROM orders WHERE id = ?').get(order.id).email, customer.email)

  const [receipt] = await mailTo(customer.email, since)
  assert.equal(receipt.subject, `Porosia ${order.number} u pranua`)
  assert.match(receipt.html, /Paguan te dera/)
  const [alert] = await mailTo('pronari@tezga.test', since)
  assert.equal(alert.subject, `Ke porosi të re: ${order.number}`)
})

refuses('POST /api/shops/:slug/orders', 'a total that changed (409) and a phone that is not +383/+389 (400)', async () => {
  const cookie = await as('klienti')
  const base = {
    items: [{ variant_id: scarf(), quantity: 1 }],
    first_name: 'Arta', last_name: 'Krasniqi', city: 'Prizren', address: 'Rruga e Shkronjave 7',
  }
  const changed = await call('POST', '/api/shops/butiku-era/orders', { cookie, body: { ...base, phone: '+38344111333', expected_total: 1 } })
  assert.equal(changed.status, 409)
  assert.equal(changed.body.code, 'PRICE_CHANGED')
  assert.equal(changed.body.total, 1150)
  const foreign = await call('POST', '/api/shops/butiku-era/orders', { cookie, body: { ...base, phone: '+355 69 123 4567', expected_total: 1150 } })
  assert.equal(foreign.status, 400)
  assert.ok(foreign.body.fields.phone)
})

works('GET /api/orders', 'only my own orders', async () => {
  const customer = await newCustomer()
  const order = await placeScarfOrder(customer.cookie)
  const res = await call('GET', '/api/orders', { cookie: customer.cookie })
  assert.equal(res.status, 200)
  assert.deepEqual(res.body.orders.map((o) => o.id), [order.id])
})

refuses('GET /api/orders', 'the shop staff (403)', async () => {
  assert.equal((await call('GET', '/api/orders', { cookie: await as('stafi') })).status, 403)
})

works('GET /api/orders/:id', 'my order with its lines and the shop phone', async () => {
  const customer = await newCustomer()
  const order = await placeScarfOrder(customer.cookie)
  const res = await call('GET', `/api/orders/${order.id}`, { cookie: customer.cookie })
  assert.equal(res.status, 200)
  assert.equal(res.body.order.items[0].product_name, 'Shall')
  assert.equal(res.body.order.shop_phone, '+38344555111')
})

refuses('GET /api/orders/:id', 'the order of another customer answers 404, like one that does not exist', async () => {
  const res = await call('GET', '/api/orders/1', { cookie: await as('klienti') }) // order 1 is klienti2's
  assert.equal(res.status, 404)
  assert.deepEqual(res.body, (await call('GET', '/api/orders/999999', { cookie: await as('klienti') })).body)
})

works('GET /api/shop/orders', 'the orders of my shop, a status filter and the summary', async () => {
  const order = await placeScarfOrder((await newCustomer()).cookie)
  const all = await call('GET', '/api/shop/orders', { cookie: await as('stafi') })
  assert.equal(all.status, 200)
  assert.ok(all.body.orders.some((o) => o.id === order.id))
  assert.ok(all.body.summary.counts.new >= 1)
  const confirmed = await call('GET', '/api/shop/orders?status=confirmed', { cookie: await as('stafi') })
  assert.ok(confirmed.body.orders.every((o) => o.status === 'confirmed'))
})

refuses('GET /api/shop/orders', 'another shop sees none of them, a customer gets 403, an unknown status 400', async () => {
  const order = await placeScarfOrder((await newCustomer()).cookie)
  const other = await call('GET', '/api/shop/orders', { cookie: await as('pronari2') })
  assert.equal(other.body.orders.some((o) => o.id === order.id), false)
  assert.equal((await call('GET', '/api/shop/orders', { cookie: await as('klienti') })).status, 403)
  assert.equal((await call('GET', '/api/shop/orders?status=lost', { cookie: await as('pronari') })).status, 400)
})

works('GET /api/shop/orders/:id', 'one order of my shop, with the risky mark', async () => {
  const res = await call('GET', '/api/shop/orders/1', { cookie: await as('pronari') })
  assert.equal(res.status, 200)
  assert.equal(res.body.order.is_risky, true) // the seed phone refused 2 deliveries
})

refuses('GET /api/shop/orders/:id', 'an order of another shop (404) and a broken id (404)', async () => {
  assert.equal((await call('GET', '/api/shop/orders/1', { cookie: await as('pronari2') })).status, 404)
  assert.equal((await call('GET', '/api/shop/orders/1%20OR%201', { cookie: await as('pronari') })).status, 404)
})

works('POST /api/shop/orders/:id/confirm', 'new → confirmed, and the customer gets an email', async () => {
  const customer = await newCustomer()
  const order = await placeScarfOrder(customer.cookie)
  const since = ctx.sentMail.length
  const res = await call('POST', `/api/shop/orders/${order.id}/confirm`, { cookie: await as('stafi'), body: {} })
  assert.equal(res.status, 200)
  assert.equal(res.body.order.status, 'confirmed')
  const [mail] = await mailTo(customer.email, since)
  assert.equal(mail.subject, `Porosia ${order.number} u konfirmua`)
})

refuses('POST /api/shop/orders/:id/confirm', 'twice (409), by another shop (404), by the customer (403)', async () => {
  const customer = await newCustomer()
  const order = await placeScarfOrder(customer.cookie)
  assert.equal((await call('POST', `/api/shop/orders/${order.id}/confirm`, { cookie: await as('pronari2'), body: {} })).status, 404)
  assert.equal((await call('POST', `/api/shop/orders/${order.id}/confirm`, { cookie: customer.cookie, body: {} })).status, 403)
  assert.equal((await call('POST', `/api/shop/orders/${order.id}/confirm`, { cookie: await as('pronari'), body: {} })).status, 200)
  const again = await call('POST', `/api/shop/orders/${order.id}/confirm`, { cookie: await as('pronari'), body: {} })
  assert.equal(again.status, 409)
  assert.equal(again.body.code, 'NOT_NEW')
})
