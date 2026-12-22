// Health, uploads, sign-up / sign-in / sign-out, the email link, /api/me.
import assert from 'node:assert/strict'
import { as, call, cookieOf, ctx, mailTo, newCustomer, newSeller, PASSWORD, refuses, works } from '../helpers.js'

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)])

works('GET /health', 'the server and the database answer', async () => {
  const res = await call('GET', '/health')
  assert.equal(res.status, 200)
  assert.equal(res.body.status, 'ok')
  assert.ok(res.body.tables >= 16)
})

refuses('GET /health', 'it shows no user data, only counts', async () => {
  const res = await call('GET', '/health')
  assert.deepEqual(Object.keys(res.body).sort(), ['database', 'status', 'tables'])
})

works('GET /uploads/:file', 'an uploaded logo is served as an image', async () => {
  const seller = await newSeller()
  const up = await call('POST', `/api/my-shops/${seller.slug}/logo`, { cookie: seller.cookie, raw: PNG, type: 'image/png' })
  assert.equal(up.status, 200)
  const res = await fetch(ctx.base + up.body.shop.logo_url)
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('content-type'), 'image/png')
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
})

refuses('GET /uploads/:file', 'a file that does not exist, or a path out of the folder', async () => {
  assert.equal((await call('GET', '/uploads/nope.png')).status, 404)
  assert.equal((await call('GET', '/uploads/..%2Ftest.db')).status, 404)
  assert.equal((await call('GET', '/uploads/%2e%2e/test.db')).status, 404)
})

// ---------- Sign-up, sign-in, sign-out ----------

works('POST /api/auth/sign-up/email', 'a new account is a customer and gets the "confirm your email" email', async () => {
  const since = ctx.sentMail.length
  const email = `ri-${Date.now()}@tezga.test`
  const res = await call('POST', '/api/auth/sign-up/email', { body: { name: 'Vjosa Hoxha', email, password: 'nje-fjalekalim' } })
  assert.equal(res.status, 200)
  assert.deepEqual(res.body, { ok: true }) // the session token is only in the httpOnly cookie
  const me = await call('GET', '/api/me', { cookie: cookieOf(res) })
  assert.equal(me.body.user.role, 'customer')
  assert.equal(me.body.user.email_verified, false)

  const [mail] = await mailTo(email, since)
  assert.equal(mail.subject, 'Konfirmo email-in tënd në Tezga')
  assert.match(mail.html, /Mirë se erdhe, Vjosa Hoxha!/)
  assert.match(mail.text, /\/api\/auth\/verify-email\?token=/)
})

refuses('POST /api/auth/sign-up/email', 'bad fields (400) and an email that already has an account (422)', async () => {
  const bad = await call('POST', '/api/auth/sign-up/email', { body: { name: 'A', email: 'jo-email', password: '123' } })
  assert.equal(bad.status, 400)
  assert.deepEqual(Object.keys(bad.body.fields).sort(), ['email', 'name', 'password'])
  const twice = await call('POST', '/api/auth/sign-up/email', { body: { name: 'Arta', email: 'klienti@tezga.test', password: PASSWORD } })
  assert.equal(twice.status, 422)
  // The role cannot be chosen: is_tezga_admin in the request is ignored.
  const sneaky = await call('POST', '/api/auth/sign-up/email', {
    body: { name: 'Hakeri', email: `h-${Date.now()}@tezga.test`, password: PASSWORD, is_tezga_admin: 1, role: 'admin' },
  })
  const me = await call('GET', '/api/me', { cookie: cookieOf(sneaky) })
  assert.equal(me.body.user.role, 'customer')
})

works('POST /api/auth/sign-in/email', 'right email and password give a session', async () => {
  const res = await call('POST', '/api/auth/sign-in/email', { body: { email: 'pronari@tezga.test', password: PASSWORD } })
  assert.equal(res.status, 200)
  assert.match(res.headers.get('set-cookie'), /HttpOnly/i)
})

refuses('POST /api/auth/sign-in/email', 'a wrong password (401), and a request from another website (403)', async () => {
  const wrong = await call('POST', '/api/auth/sign-in/email', { body: { email: 'pronari@tezga.test', password: 'gabim-gabim' } })
  assert.equal(wrong.status, 401)
  const otherSite = await call('POST', '/api/auth/sign-in/email', {
    origin: 'https://evil.example', body: { email: 'pronari@tezga.test', password: PASSWORD },
  })
  assert.equal(otherSite.status, 403)
})

works('POST /api/auth/sign-out', 'the session ends', async () => {
  const signIn = await call('POST', '/api/auth/sign-in/email', { body: { email: 'klienti@tezga.test', password: PASSWORD } })
  const cookie = cookieOf(signIn)
  assert.equal((await call('POST', '/api/auth/sign-out', { cookie, body: {} })).status, 200)
  assert.equal((await call('GET', '/api/me', { cookie })).status, 401)
})

refuses('POST /api/auth/sign-out', 'from another website', async () => {
  const cookie = await as('klienti')
  assert.equal((await call('POST', '/api/auth/sign-out', { cookie, origin: 'https://evil.example', body: {} })).status, 403)
  assert.equal((await call('GET', '/api/me', { cookie })).status, 200) // still signed in
})

// ---------- The email link (flow 3, step 3) ----------

async function verificationLink(email, since) {
  const [mail] = await mailTo(email, since)
  return new URL(mail.text.match(/https?:\/\/\S+verify-email\S+/)[0])
}

works('GET /api/auth/verify-email', 'the link confirms the email and lands on our page', async () => {
  const since = ctx.sentMail.length
  const seller = await newSeller(undefined, { verified: false })
  const link = await verificationLink(seller.email, since)
  const res = await call('GET', link.pathname + link.search, { redirect: 'manual' })
  assert.equal(res.status, 302)
  assert.equal(res.headers.get('location'), '/email-konfirmuar')
  assert.equal(ctx.db.prepare('SELECT email_verified FROM users WHERE id = ?').get(seller.id).email_verified, 1)
})

refuses('GET /api/auth/verify-email', 'a made-up token, and a link that tries to send you to another website', async () => {
  const bad = await call('GET', '/api/auth/verify-email?token=abc.def.ghi', { redirect: 'manual' })
  assert.equal(bad.status, 302)
  assert.equal(bad.headers.get('location'), '/email-konfirmuar?error=INVALID_TOKEN')

  const since = ctx.sentMail.length
  const user = await newCustomer()
  const link = await verificationLink(user.email, since)
  link.searchParams.set('callbackURL', 'https://evil.example/steal')
  const res = await call('GET', link.pathname + link.search, { redirect: 'manual' })
  assert.equal(res.headers.get('location'), '/email-konfirmuar') // always our own page
})

// ---------- Me ----------

works('GET /api/me', 'who I am, my role from the database, my shops', async () => {
  const { body } = await call('GET', '/api/me', { cookie: await as('pronari2') })
  assert.equal(body.user.role, 'owner')
  assert.deepEqual(body.user.shops.map((s) => s.slug).sort(), ['lumi-sport', 'teknika-lumi'])
})

refuses('GET /api/me', 'signed out, and with a made-up cookie', async () => {
  assert.equal((await call('GET', '/api/me')).status, 401)
  assert.equal((await call('GET', '/api/me', { cookie: 'better-auth.session_token=abc.def' })).status, 401)
})

works('POST /api/me/verify-email', 'sends the email once more', async () => {
  const user = await newCustomer()
  const since = ctx.sentMail.length
  const res = await call('POST', '/api/me/verify-email', { cookie: user.cookie, body: {} })
  assert.equal(res.status, 200)
  assert.equal((await mailTo(user.email, since)).length, 1)
})

refuses('POST /api/me/verify-email', 'already confirmed (409), twice in a minute (429), signed out (401)', async () => {
  assert.equal((await call('POST', '/api/me/verify-email', { cookie: await as('pronari'), body: {} })).status, 409)
  const user = await newCustomer()
  assert.equal((await call('POST', '/api/me/verify-email', { cookie: user.cookie, body: {} })).status, 200)
  assert.equal((await call('POST', '/api/me/verify-email', { cookie: user.cookie, body: {} })).status, 429)
  assert.equal((await call('POST', '/api/me/verify-email', { body: {} })).status, 401)
})
