// The two tests of flow 1 (docs/flow-1.md). Run with `npm test`.
// They start the real API on a temporary database and talk to it over HTTP, like the browser does.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'

const dir = mkdtempSync(join(tmpdir(), 'tezga-test-'))
process.env.DB_PATH = join(dir, 'test.db')
process.env.BETTER_AUTH_SECRET = 'only-for-tests-0123456789-0123456789'

let server, base, db, endpoints

before(async () => {
  await import('../src/migrate.js')
  await import('../src/seed.js')
  ;({ db } = await import('../src/db.js'))
  const api = await import('../src/app.js')
  endpoints = api.endpoints
  server = api.app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  base = `http://localhost:${server.address().port}`
})

after(() => {
  server?.close()
  db?.close()
  rmSync(dir, { recursive: true, force: true })
})

function call(method, path, { cookie, body } = {}) {
  return fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:5173',
      ...(cookie && { Cookie: cookie }),
    },
    body: body && JSON.stringify(body),
  })
}

test('rule 3: a customer cannot order more than the available stock', async () => {
  const signUp = await call('POST', '/api/auth/sign-up/email', {
    body: { name: 'Klient Prove', email: 'prove@tezga.test', password: 'nje-fjalekalim' },
  })
  assert.equal(signUp.status, 200)
  const cookie = signUp.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')

  const { products } = await (await call('GET', '/api/shops/butiku-era', { cookie })).json()
  const variant = products.find((p) => p.name === 'Fustan vere').variants.find((v) => v.size === 'S')
  const stock = () => db.prepare('SELECT stock FROM product_variants WHERE id = ?').get(variant.id).stock
  const orders = () => db.prepare('SELECT COUNT(*) AS n FROM orders').get().n
  assert.equal(stock(), 2)
  const ordersBefore = orders()

  // 29 € each, over 50 € delivery is free.
  const order = (items, expected_total) =>
    call('POST', '/api/shops/butiku-era/orders', {
      cookie,
      body: {
        items, expected_total,
        first_name: 'Klient', last_name: 'Prove', phone: '+383 44 111 222',
        city: 'Prishtinë', address: 'Rruga B 10',
      },
    })

  // One more than there is, also when it is split over two lines: refused, and nothing is saved.
  const tooMany = [
    [{ variant_id: variant.id, quantity: 3 }],
    [{ variant_id: variant.id, quantity: 2 }, { variant_id: variant.id, quantity: 1 }],
  ]
  for (const items of tooMany) {
    const refused = await order(items, 8700)
    assert.equal(refused.status, 409)
    assert.equal((await refused.json()).code, 'OUT_OF_STOCK')
  }
  assert.equal(stock(), 2)
  assert.equal(orders(), ordersBefore)

  // Two orders for the last pieces at the same moment: exactly one gets them.
  const lastPieces = [{ variant_id: variant.id, quantity: 2 }]
  const race = await Promise.all([order(lastPieces, 5800), order(lastPieces, 5800)])
  assert.deepEqual(race.map((r) => r.status).sort(), [201, 409])
  assert.equal(stock(), 0)
  assert.equal(orders(), ordersBefore + 1)
})

test('a signed-out request is refused on every endpoint', async () => {
  const orderBefore = db.prepare('SELECT * FROM orders WHERE id = 1').get()
  const paths = endpoints.map(([method, path]) => [
    method.toUpperCase(),
    path.replace(':slug', 'butiku-era').replace(':id', '1'),
  ])
  assert.ok(paths.length >= 9)
  paths.push(['GET', '/api/ai-test/status'], ['GET', '/api/auth/list-sessions'], ['GET', '/api/does-not-exist'])

  for (const [method, path] of paths) {
    const refused = await call(method, path, { body: method === 'POST' ? {} : undefined })
    assert.equal(refused.status, 401, `${method} ${path}`)
    assert.deepEqual(await refused.json(), { error: 'Kyçu për të vazhduar.', code: 'SIGNED_OUT' })
  }

  // A made-up cookie is the same as no cookie.
  const fake = await call('GET', '/api/orders', { cookie: 'better-auth.session_token=abc.def' })
  assert.equal(fake.status, 401)
  assert.deepEqual(db.prepare('SELECT * FROM orders WHERE id = 1').get(), orderBefore)
})
