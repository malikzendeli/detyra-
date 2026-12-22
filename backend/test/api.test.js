// A test for every endpoint: at least one that shows it works and one that shows it refuses what it
// must refuse (signed out, wrong role, someone else's data, a broken rule). Run with `npm test`.
// The last test reads the routes from the server itself and fails if any route is missing one of the two.
import './env.js' // first: temporary folder, memory mail, fake AI and Telegram
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { call, covered, ctx, pathOf, startApi } from './helpers.js'
import './api/basics.js'
import './api/flow1.js'
import './api/flow2.js'
import './api/flow3.js'
import './api/ai-test.js'

startApi()

test('closed by default: every /api route except the three auth ones answers 401 when signed out', async () => {
  const open = new Set(['POST /api/auth/sign-up/email', 'POST /api/auth/sign-in/email', 'POST /api/auth/sign-out', 'GET /api/auth/verify-email'])
  for (const route of ctx.api.allRoutes().filter((r) => r.includes(' /api/') && !open.has(r))) {
    const [method] = route.split(' ')
    const res = await call(method, pathOf(route, { slug: 'butiku-era', id: '1' }), { body: method === 'GET' ? undefined : {} })
    assert.equal(res.status, 401, route)
    assert.equal(res.body.code, 'SIGNED_OUT', route)
  }
})

test('every route has a test that works and a test that refuses', () => {
  const routes = ctx.api.allRoutes()
  assert.ok(routes.length >= 40, `only ${routes.length} routes found`)
  const missing = routes.flatMap((route) => {
    const c = covered.get(route) ?? { works: 0, refuses: 0 }
    return [!c.works && `${route}: no "works" test`, !c.refuses && `${route}: no "refuses" test`].filter(Boolean)
  })
  assert.deepEqual(missing, [])
  // And no test names a route that does not exist (a typo would hide a missing test).
  assert.deepEqual([...covered.keys()].filter((r) => !routes.includes(r)), [])
  console.log(`  ${routes.length} routes, each with a test that works and one that refuses`)
})
