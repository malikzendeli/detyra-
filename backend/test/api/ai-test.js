// The internal /ai-test page (rules-and-flows → the AI exception). Only the Tezga admin, only from
// this computer. Fake Claude: no call reaches Anthropic. The key is written to a temporary .env.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { as, call, fakeAi, refuses, works } from '../helpers.js'

const admin = () => as('admin')
const KEY = 'sk-ant-api03-test-key-only-for-the-tests-0000'

works('GET /api/ai-test/status', 'the admin sees models, budget, limits, a hint of the key', async () => {
  const res = await call('GET', '/api/ai-test/status', { cookie: await admin() })
  assert.equal(res.status, 200)
  assert.ok(res.body.models.some((m) => m.id === 'claude-haiku-5-5'))
  assert.equal(res.body.keyHint.includes(process.env.ANTHROPIC_API_KEY), false) // never the whole key
})

refuses('GET /api/ai-test/status', 'every other role (403)', async () => {
  for (const who of ['klienti', 'pronari', 'stafi']) {
    assert.equal((await call('GET', '/api/ai-test/status', { cookie: await as(who) })).status, 403, who)
  }
})

works('PUT /api/ai-test/rate-limits', 'saves calls per hour and per day', async () => {
  const res = await call('PUT', '/api/ai-test/rate-limits', { cookie: await admin(), body: { perHour: 20, perDay: 100 } })
  assert.equal(res.status, 200)
  assert.equal(res.body.rate.perHour, 20)
})

refuses('PUT /api/ai-test/rate-limits', 'more per hour than per day (400), an owner (403)', async () => {
  assert.equal((await call('PUT', '/api/ai-test/rate-limits', { cookie: await admin(), body: { perHour: 50, perDay: 10 } })).status, 400)
  assert.equal((await call('PUT', '/api/ai-test/rate-limits', { cookie: await as('pronari'), body: { perHour: 1, perDay: 1 } })).status, 403)
})

works('GET /api/ai-test/log', 'a summary of the AI calls of the last days', async () => {
  const res = await call('GET', '/api/ai-test/log?days=7', { cookie: await admin() })
  assert.equal(res.status, 200)
  assert.equal(typeof res.body.summary.modelCalls, 'number')
})

refuses('GET /api/ai-test/log', 'staff (403)', async () => {
  assert.equal((await call('GET', '/api/ai-test/log', { cookie: await as('stafi') })).status, 403)
})

works('DELETE /api/ai-test/cache', 'empties the cache', async () => {
  const res = await call('DELETE', '/api/ai-test/cache', { cookie: await admin() })
  assert.equal(res.status, 200)
  assert.equal(res.body.cache.entries, 0)
})

refuses('DELETE /api/ai-test/cache', 'a customer (403)', async () => {
  assert.equal((await call('DELETE', '/api/ai-test/cache', { cookie: await as('klienti') })).status, 403)
})

works('PUT /api/ai-test/budget', 'sets the monthly limit in dollars', async () => {
  const res = await call('PUT', '/api/ai-test/budget', { cookie: await admin(), body: { limitUsd: 5 } })
  assert.equal(res.status, 200)
  assert.equal(res.body.budget.limitUsd, 5)
})

refuses('PUT /api/ai-test/budget', 'a negative limit (400), an owner (403)', async () => {
  assert.equal((await call('PUT', '/api/ai-test/budget', { cookie: await admin(), body: { limitUsd: -1 } })).status, 400)
  assert.equal((await call('PUT', '/api/ai-test/budget', { cookie: await as('pronari'), body: { limitUsd: 900 } })).status, 403)
})

works('POST /api/ai-test/key', 'a key that Anthropic accepts is saved in .env, and only a hint goes back', async () => {
  const res = await call('POST', '/api/ai-test/key', { cookie: await admin(), body: { apiKey: KEY } })
  assert.equal(res.status, 200)
  assert.equal(res.body.keyHint, `${KEY.slice(0, 10)}…${KEY.slice(-4)}`)
  assert.match(readFileSync(process.env.ENV_FILE, 'utf8'), new RegExp(`^ANTHROPIC_API_KEY=${KEY}$`, 'm'))
})

refuses('POST /api/ai-test/key', 'something that is not a key (400), staff (403)', async () => {
  assert.equal((await call('POST', '/api/ai-test/key', { cookie: await admin(), body: { apiKey: 'password123' } })).status, 400)
  assert.equal((await call('POST', '/api/ai-test/key', { cookie: await as('stafi'), body: { apiKey: KEY } })).status, 403)
})

works('POST /api/ai-test/key/test', 'checks the saved key with the chosen model', async () => {
  const res = await call('POST', '/api/ai-test/key/test', { cookie: await admin(), body: { model: 'claude-haiku-5-5' } })
  assert.equal(res.status, 200)
  assert.equal(res.body.ok, true)
})

refuses('POST /api/ai-test/key/test', 'a customer (403)', async () => {
  assert.equal((await call('POST', '/api/ai-test/key/test', { cookie: await as('klienti'), body: {} })).status, 403)
})

works('POST /api/ai-test/run', 'streams the fake answer and its cost', async () => {
  fakeAi.reset()
  const res = await call('POST', '/api/ai-test/run', {
    cookie: await admin(), body: { model: 'claude-haiku-5-5', effort: 'low', text: 'Bluzë liri, e bardhë', useCache: false },
  })
  assert.equal(res.status, 200)
  const done = res.text.trim().split('\n').map((l) => JSON.parse(l)).at(-1)
  assert.equal(done.type, 'done')
  assert.equal(done.metrics.inputTokens, 120)
})

refuses('POST /api/ai-test/run', 'an unknown model (400), an owner (403)', async () => {
  assert.equal((await call('POST', '/api/ai-test/run', { cookie: await admin(), body: { model: 'gpt', effort: 'low', text: 'x' } })).status, 400)
  assert.equal((await call('POST', '/api/ai-test/run', { cookie: await as('pronari'), body: { model: 'claude-haiku-5-5', effort: 'low', text: 'x' } })).status, 403)
})

works('DELETE /api/ai-test/key', 'removes the key from .env', async () => {
  const res = await call('DELETE', '/api/ai-test/key', { cookie: await admin() })
  assert.equal(res.status, 200)
  assert.equal(res.body.keyConfigured, false)
  assert.doesNotMatch(readFileSync(process.env.ENV_FILE, 'utf8'), /ANTHROPIC_API_KEY/)
  process.env.ANTHROPIC_API_KEY = 'sk-ant-test-not-a-real-key-000000000000' // back, for the tests after this one
})

refuses('DELETE /api/ai-test/key', 'staff (403)', async () => {
  assert.equal((await call('DELETE', '/api/ai-test/key', { cookie: await as('stafi') })).status, 403)
})
