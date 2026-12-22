// Shared by the endpoint tests: one real API on a temporary database, fakes for mail, AI and Telegram,
// sign-in helpers, and the register that checks every route has a test that works and one that refuses.
import { rmSync } from 'node:fs'
import { after, before, test } from 'node:test'
import Anthropic from '@anthropic-ai/sdk'
import { TEST_DIR } from './env.js'

export const PASSWORD = 'tezga-prova-1' // the seed users (src/seed.js)
export const ORIGIN = 'http://localhost:5173'

/** Filled in by start(): base URL, db, the modules the tests look into. */
export const ctx = {}

// ---------- Fakes ----------

/** The fake Claude: mode 'ok' | 'slow' (never writes) | 'down' (no connection) | 'refuse'. */
export const fakeAi = {
  mode: 'ok',
  text: 'SQ: Bluzë liri e lehtë, për ditët e nxehta.\nMK: Лесна ленена блуза за топлите денови.\nEN: A light linen top for hot days.',
  calls: [],
  reset() {
    this.mode = 'ok'
    this.calls.length = 0
  },
}

function fakeStream(params) {
  fakeAi.calls.push(params)
  const { mode, text } = fakeAi
  let aborted = false
  let wake = () => {}
  return {
    abort() {
      aborted = true
      wake()
    },
    async *[Symbol.asyncIterator]() {
      if (mode === 'down') throw new Anthropic.APIConnectionError({ message: 'fake: no connection' })
      yield { type: 'message_start', message: { model: params.model, usage: { input_tokens: 120, output_tokens: 0 } } }
      if (mode === 'slow') {
        await new Promise((resolve) => (wake = resolve))
        throw new Anthropic.APIUserAbortError()
      }
      for (const piece of text.split(/(?<= )/)) {
        if (aborted) throw new Anthropic.APIUserAbortError()
        yield { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: piece } }
      }
      yield { type: 'message_delta', usage: { output_tokens: 60 } }
    },
    async finalMessage() {
      return {
        model: params.model,
        stop_reason: mode === 'refuse' ? 'refusal' : 'end_turn',
        usage: { input_tokens: 120, output_tokens: 60 },
        content: [{ type: 'text', text }],
      }
    },
  }
}

const fakeAnthropic = () => ({
  models: {
    retrieve: async (id) => {
      fakeAi.calls.push({ retrieve: id })
      return { id }
    },
  },
  beta: { messages: { stream: fakeStream } },
})

/** The fake Telegram bot: `updates` are the messages people sent it, `sent` what it sent. */
export const fakeTelegram = {
  on: true,
  updates: [],
  sent: [],
  nextId: 1,
  /** Someone tapped Start in t.me/TezgaTestBot?start=<code>. */
  start(code, chatId = 555001) {
    this.updates.push({ update_id: this.nextId++, message: { text: `/start ${code}`, chat: { id: chatId } } })
  },
}

const telegramClient = {
  configured: () => fakeTelegram.on,
  async call(method, body) {
    if (method === 'getMe') return { username: 'TezgaTestBot' }
    if (method === 'getUpdates') return fakeTelegram.updates.splice(0).filter((u) => u.update_id >= body.offset)
    if (method === 'sendMessage') {
      fakeTelegram.sent.push(body)
      return { message_id: fakeTelegram.sent.length }
    }
    throw new Error(`fake telegram: ${method}`)
  },
}

// ---------- The API ----------

/** Starts the API once per test file. */
export function startApi() {
  before(async () => {
    await import('../src/migrate.js')
    await import('../src/seed.js')
    const [{ db }, api, mail, aiClient, telegram, notify, orderFlow] = await Promise.all([
      import('../src/db.js'),
      import('../src/app.js'),
      import('../src/mail.js'),
      import('../src/ai-client.js'),
      import('../src/telegram.js'),
      import('../src/notify.js'),
      import('../src/order-flow.js'),
    ])
    // Enough scarves for every test that places an order (the seed has 10).
    db.prepare("UPDATE product_variants SET stock = 500 WHERE sku = 'SHALL'").run()
    aiClient.useAnthropic(fakeAnthropic)
    telegram.useTelegram(telegramClient)
    Object.assign(ctx, { db, api, sentMail: mail.sentMail, notificationsDone: notify.notificationsDone, sweepOrders: orderFlow.sweepOrders })
    ctx.server = api.app.listen(0)
    await new Promise((resolve) => ctx.server.once('listening', resolve))
    ctx.base = `http://localhost:${ctx.server.address().port}`
  })
  after(() => {
    ctx.server?.close()
    ctx.db?.close()
    rmSync(TEST_DIR, { recursive: true, force: true })
  })
}

/** One request like the browser makes it: JSON, our own Origin, the session cookie. */
export async function call(method, path, { cookie, body, raw, type, origin = ORIGIN, redirect = 'follow' } = {}) {
  const res = await fetch(ctx.base + path, {
    method,
    redirect,
    headers: {
      'Content-Type': type ?? 'application/json',
      ...(origin && { Origin: origin }),
      ...(cookie && { Cookie: cookie }),
    },
    body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
  })
  const text = await res.text()
  let json = null
  try {
    json = JSON.parse(text)
  } catch {
    // not JSON (a photo, a stream, a redirect)
  }
  return { status: res.status, body: json, text, headers: res.headers }
}

export const cookieOf = (res) => res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')

const sessions = new Map()
/** A signed-in seed user: 'klienti', 'klienti2', 'pronari', 'stafi', 'pronari2', 'admin'. */
export async function as(who) {
  if (!sessions.has(who)) {
    const res = await call('POST', '/api/auth/sign-in/email', { body: { email: `${who}@tezga.test`, password: PASSWORD } })
    if (res.status !== 200) throw new Error(`sign-in as ${who}: ${res.status} ${res.text}`)
    sessions.set(who, cookieOf(res))
  }
  return sessions.get(who)
}

let people = 0
/** A brand-new customer account. Returns { cookie, email, id }. */
export async function newCustomer(name = 'Klient i Ri') {
  const email = `njeri${++people}-${Date.now()}@tezga.test`
  const res = await call('POST', '/api/auth/sign-up/email', { body: { name, email, password: PASSWORD } })
  if (res.status !== 200) throw new Error(`sign-up: ${res.status} ${res.text}`)
  const { id } = ctx.db.prepare('SELECT id FROM users WHERE email = ?').get(email)
  return { cookie: cookieOf(res), email, id }
}

/** A seller with a draft shop (flow 3, steps 1–2). Returns { cookie, email, id, slug }. */
export async function newSeller(slug = `dyqan-${++people}-${Date.now() % 100000}`, { verified = true } = {}) {
  const seller = await newCustomer('Shitës i Ri')
  const res = await call('POST', '/api/my-shops', {
    cookie: seller.cookie,
    body: { name: 'Dyqani Im', slug, country: 'XK', phone: '+383 44 999 000' },
  })
  if (res.status !== 201) throw new Error(`create shop: ${res.status} ${res.text}`)
  if (verified) ctx.db.prepare('UPDATE users SET email_verified = 1 WHERE id = ?').run(seller.id)
  return { ...seller, slug }
}

// ---------- Orders for the tests ----------

const variantId = (sku) => ctx.db.prepare('SELECT id FROM product_variants WHERE sku = ?').get(sku).id

/** A new order of one scarf (9.50 € + 2 € delivery to Prizren) in Butiku Era, by `cookie`. Returns the order. */
let phones = 0
/** A different valid phone each time, so rule 6 (3 open orders per phone) never gets in the way. */
export const nextPhone = () => `+38344${String(200000 + ++phones)}`

export async function placeScarfOrder(cookie, { phone = nextPhone(), coupon } = {}) {
  const items = [{ variant_id: variantId('SHALL'), quantity: 1 }]
  const quote = await call('POST', '/api/shops/butiku-era/quote', { cookie, body: { items, coupon, city: 'Prizren' } })
  const res = await call('POST', '/api/shops/butiku-era/orders', {
    cookie,
    body: {
      items, coupon, expected_total: quote.body.total,
      first_name: 'Arta', last_name: 'Krasniqi', phone, city: 'Prizren', address: 'Rruga e Shkronjave 7',
    },
  })
  if (res.status !== 201) throw new Error(`order: ${res.status} ${res.text}`)
  return res.body.order
}

export const scarfStock = () => ctx.db.prepare("SELECT stock FROM product_variants WHERE sku = 'SHALL'").get().stock

/** The emails sent to `to` since `since` (an index into sentMail). */
export async function mailTo(to, since = 0) {
  await ctx.notificationsDone()
  return ctx.sentMail.slice(since).filter((m) => m.to === to)
}

// ---------- Every route has a test that works and one that refuses ----------

export const covered = new Map() // "METHOD /path" -> { works, refuses }

function mark(route, kind) {
  if (!/^(GET|POST|PUT|PATCH|DELETE) \//.test(route)) throw new Error(`not a route: ${route}`)
  const entry = covered.get(route) ?? { works: 0, refuses: 0 }
  entry[kind] += 1
  covered.set(route, entry)
}

/** A test that shows `route` does its job. */
export function works(route, title, fn) {
  mark(route, 'works')
  test(`${route} works: ${title}`, fn)
}

/** A test that shows `route` refuses what it must refuse (signed out, wrong role, someone else's data, a rule). */
export function refuses(route, title, fn) {
  mark(route, 'refuses')
  test(`${route} refuses: ${title}`, fn)
}

/** Fills in :params of a route. */
export const pathOf = (route, params = {}) =>
  route.split(' ')[1].replace(/:(\w+)/g, (_, name) => encodeURIComponent(params[name] ?? 'x'))
