// Flow 2: cancel, ship, complete, return, the customer's own cancel, 24 h / 72 h. docs/flow-2.md.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { as, call, ctx, fakeTelegram, mailTo, newCustomer, placeScarfOrder, refuses, scarfStock, works } from '../helpers.js'

const post = async (who, path, body = {}) => call('POST', path, { cookie: typeof who === 'string' ? await as(who) : who.cookie, body })
const couponUses = () => ctx.db.prepare("SELECT used_count FROM coupons WHERE code = 'ERA10'").get().used_count
const refusals = (phone) => ctx.db.prepare('SELECT refused_count FROM customer_phones WHERE phone = ?').get(phone).refused_count

/** An order already moved along to `status` by the shop. */
async function orderAt(status, customer) {
  customer ??= await newCustomer()
  const order = await placeScarfOrder(customer.cookie)
  if (status !== 'new') assert.equal((await post('pronari', `/api/shop/orders/${order.id}/confirm`)).status, 200)
  if (status === 'shipped') {
    assert.equal((await post('pronari', `/api/shop/orders/${order.id}/ship`, { courier_name: 'Postë Express' })).status, 200)
  }
  return { order, customer }
}

works('POST /api/shop/orders/:id/cancel', 'with a reason: stock and coupon use come back once, the customer is told why', async () => {
  const customer = await newCustomer()
  const stock = scarfStock()
  const uses = couponUses()
  // 3 scarves = 28.50 €, over the 20 € minimum of the coupon ERA10
  const items = [{ variant_id: ctx.db.prepare("SELECT id FROM product_variants WHERE sku = 'SHALL'").get().id, quantity: 3 }]
  const quote = await call('POST', '/api/shops/butiku-era/quote', { cookie: customer.cookie, body: { items, coupon: 'ERA10', city: 'Pejë' } })
  const placed = await call('POST', '/api/shops/butiku-era/orders', {
    cookie: customer.cookie,
    body: { items, coupon: 'ERA10', expected_total: quote.body.total, first_name: 'Arta', last_name: 'Krasniqi', phone: '+38349777000', city: 'Pejë', address: 'Rruga e Gjilanit 3' },
  })
  const { id, number } = placed.body.order
  assert.equal(scarfStock(), stock - 3)
  assert.equal(couponUses(), uses + 1)

  const since = ctx.sentMail.length
  const res = await post('stafi', `/api/shop/orders/${id}/cancel`, { reason: 'Klienti nuk u përgjigj në telefon.' })
  assert.equal(res.status, 200)
  assert.equal(res.body.order.status, 'cancelled')
  assert.equal(res.body.order.cancelled_by, 'shop')
  assert.equal(scarfStock(), stock)
  assert.equal(couponUses(), uses)
  const [mail] = await mailTo(customer.email, since)
  assert.equal(mail.subject, `Porosia ${number} u anulua`)
  assert.match(mail.text, /Arsyeja: Klienti nuk u përgjigj në telefon\./)

  // Twice: 409, and the stock does not come back a second time.
  assert.equal((await post('stafi', `/api/shop/orders/${id}/cancel`, { reason: 'prapë' })).status, 409)
  assert.equal(scarfStock(), stock)
})

refuses('POST /api/shop/orders/:id/cancel', 'no reason (400), a shipped order (409), another shop (404)', async () => {
  const { order } = await orderAt('shipped')
  assert.equal((await post('pronari', `/api/shop/orders/${order.id}/cancel`, {})).status, 400)
  assert.equal((await post('pronari2', `/api/shop/orders/${order.id}/cancel`, { reason: 'Nuk kemi stok.' })).status, 404)
  const shipped = await post('pronari', `/api/shop/orders/${order.id}/cancel`, { reason: 'Nuk kemi stok.' })
  assert.equal(shipped.status, 409)
  assert.equal(shipped.body.code, 'WRONG_STATUS')
})

works('POST /api/shop/orders/:id/ship', 'confirmed → shipped with courier and tracking code, emailed to the customer', async () => {
  const { order, customer } = await orderAt('confirmed')
  const since = ctx.sentMail.length
  const res = await post('stafi', `/api/shop/orders/${order.id}/ship`, { courier_name: 'Postë Express', tracking_code: 'PX-55120' })
  assert.equal(res.status, 200)
  assert.equal(res.body.order.status, 'shipped')
  assert.equal(res.body.order.tracking_code, 'PX-55120')
  assert.ok(res.body.order.shipped_at)
  const [mail] = await mailTo(customer.email, since)
  assert.equal(mail.subject, `Porosia ${order.number} u nis`)
  assert.match(mail.text, /PX-55120/)
})

refuses('POST /api/shop/orders/:id/ship', 'a new order that was never confirmed (409), no courier (400)', async () => {
  const { order } = await orderAt('new')
  assert.equal((await post('pronari', `/api/shop/orders/${order.id}/ship`, { courier_name: 'Postë Express' })).status, 409)
  const { order: confirmed } = await orderAt('confirmed')
  const res = await post('pronari', `/api/shop/orders/${confirmed.id}/ship`, { courier_name: ' ' })
  assert.equal(res.status, 400)
  assert.ok(res.body.fields.courier_name)
})

works('POST /api/shop/orders/:id/complete', 'shipped → completed, and it counts in this month\'s sales', async () => {
  const { order } = await orderAt('shipped')
  const before = (await call('GET', '/api/shop/orders', { cookie: await as('pronari') })).body.summary.sales_this_month
  const res = await post('pronari', `/api/shop/orders/${order.id}/complete`)
  assert.equal(res.status, 200)
  assert.equal(res.body.order.status, 'completed')
  const after = (await call('GET', '/api/shop/orders', { cookie: await as('pronari') })).body.summary.sales_this_month
  const eur = (list) => list.find((s) => s.currency === 'EUR') ?? { total: 0, orders: 0 }
  assert.equal(eur(after).total, eur(before).total + order.total)
})

refuses('POST /api/shop/orders/:id/complete', 'a confirmed order that is not shipped yet (409), a customer (403)', async () => {
  const { order, customer } = await orderAt('confirmed')
  assert.equal((await post('pronari', `/api/shop/orders/${order.id}/complete`)).status, 409)
  assert.equal((await post(customer, `/api/shop/orders/${order.id}/complete`)).status, 403)
})

works('POST /api/shop/orders/:id/return', 'shipped → returned: stock back, the phone gets a refused delivery', async () => {
  const { order } = await orderAt('shipped')
  const phone = ctx.db.prepare('SELECT phone FROM orders WHERE id = ?').get(order.id).phone
  const stock = scarfStock()
  const res = await post('stafi', `/api/shop/orders/${order.id}/return`)
  assert.equal(res.status, 200)
  assert.equal(res.body.order.status, 'returned')
  assert.equal(scarfStock(), stock + 1)
  assert.equal(refusals(phone), 1)
})

refuses('POST /api/shop/orders/:id/return', 'twice (409, stock back only once), another shop (404)', async () => {
  const { order } = await orderAt('shipped')
  assert.equal((await post('pronari2', `/api/shop/orders/${order.id}/return`)).status, 404)
  assert.equal((await post('pronari', `/api/shop/orders/${order.id}/return`)).status, 200)
  const stock = scarfStock()
  assert.equal((await post('pronari', `/api/shop/orders/${order.id}/return`)).status, 409)
  assert.equal(scarfStock(), stock)
})

works('POST /api/orders/:id/cancel', 'the customer cancels a new order: stock back, the shop gets a Telegram message', async () => {
  ctx.db.prepare("UPDATE shops SET telegram_chat_id = '777' WHERE slug = 'butiku-era'").run()
  const customer = await newCustomer()
  const order = await placeScarfOrder(customer.cookie)
  const stock = scarfStock()
  const since = ctx.sentMail.length
  const res = await post(customer, `/api/orders/${order.id}/cancel`, { reason: 'E gjeta më afër.' })
  assert.equal(res.status, 200)
  assert.equal(res.body.order.status, 'cancelled')
  assert.equal(res.body.order.cancelled_by, 'customer')
  assert.equal(scarfStock(), stock + 1)
  const [mail] = await mailTo(customer.email, since)
  assert.match(mail.text, /E anulove porosinë/)
  assert.ok(fakeTelegram.sent.some((m) => m.chat_id === '777' && m.text.includes(`e anuloi porosinë ${order.number}`)))
  ctx.db.prepare("UPDATE shops SET telegram_chat_id = NULL WHERE slug = 'butiku-era'").run()
})

refuses('POST /api/orders/:id/cancel', 'after the shop confirmed it (409, with the shop phone), someone else\'s order (404)', async () => {
  const { order, customer } = await orderAt('confirmed')
  const res = await post(customer, `/api/orders/${order.id}/cancel`)
  assert.equal(res.status, 409)
  assert.match(res.body.error, /\+38344555111/)
  assert.equal((await post('klienti', `/api/orders/${order.id}/cancel`)).status, 404)
})

test('rule 5: after 24 h the shop gets one reminder, after 72 h the order cancels itself and the stock comes back', async () => {
  const customer = await newCustomer()
  const order = await placeScarfOrder(customer.cookie)
  const at = (hoursAgo) => new Date(Date.now() - hoursAgo * 3600_000).toISOString().replace(/\.\d{3}Z$/, 'Z')
  const since = ctx.sentMail.length

  ctx.db.prepare('UPDATE orders SET created_at = ? WHERE id = ?').run(at(25), order.id)
  assert.ok(ctx.sweepOrders().reminded.includes(order.id))
  assert.equal(ctx.sweepOrders().reminded.includes(order.id), false) // only once
  assert.ok((await mailTo('pronari@tezga.test', since)).some((m) => m.subject === `Porosia ${order.number} pret prej 24 orësh`))

  const stock = scarfStock()
  ctx.db.prepare('UPDATE orders SET created_at = ? WHERE id = ?').run(at(73), order.id)
  assert.ok(ctx.sweepOrders().cancelled.includes(order.id))
  const saved = ctx.db.prepare('SELECT status, cancelled_by FROM orders WHERE id = ?').get(order.id)
  assert.deepEqual({ ...saved }, { status: 'cancelled', cancelled_by: 'system' })
  assert.equal(scarfStock(), stock + 1)
  assert.ok((await mailTo(customer.email, since)).some((m) => /brenda 72 orëve/.test(m.text)))
})
