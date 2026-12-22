// Sign-up, sign-in and roles (docs/flow-1.md). The Better Auth library hashes and checks passwords
// (scrypt) and manages sessions; this file only connects it to our tables and closes the API.
import { NodeSqliteDialect } from '@better-auth/kysely-adapter/node-sqlite-dialect'
import { betterAuth } from 'better-auth'
import { fromNodeHeaders } from 'better-auth/node'
import { Router } from 'express'
import { authSecret } from './auth-secret.js'
import { db } from './db.js'
import { verifyEmail } from './emails.js'
import { ApiError, invalidFields, ruleBroken } from './errors.js'
import { sendMail } from './mail.js'
// The address people type in the browser. The front end sends /api calls to the same address.
import { APP_URL } from './paths.js'

const PRODUCTION = process.env.NODE_ENV === 'production'
const PASSWORD_MIN = 8
const PASSWORD_MAX = 128
// Sign-in and sign-up tries per minute from one address. The tests raise it: they sign in dozens of times.
const TRIES_PER_MINUTE = Number(process.env.AUTH_TRIES_PER_MINUTE) || 20
// Where the link in the "confirm your email" email lands (a page of the front end).
const VERIFIED_PAGE = '/email-konfirmuar'

const dates = { createdAt: 'created_at', updatedAt: 'updated_at' }

export const auth = betterAuth({
  secret: authSecret(),
  baseURL: APP_URL,
  basePath: '/api/auth',
  trustedOrigins: PRODUCTION ? [] : ['http://localhost:*', 'http://127.0.0.1:*'],
  // transaction: false, because the library would keep a transaction open across `await`s on the
  // same connection that our own (synchronous) order transactions use.
  database: { dialect: new NodeSqliteDialect({ database: db }), type: 'sqlite', transaction: false },
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    minPasswordLength: PASSWORD_MIN,
    maxPasswordLength: PASSWORD_MAX,
  },
  // Flow 3, step 3: every new account gets a "confirm your email" email. Customers can order without
  // it; a seller cannot publish a shop before it (seller.js → publishShop).
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60,
    sendVerificationEmail: async ({ user, url }) => {
      await sendMail(verifyEmail({ name: user.name, email: user.email, url }))
    },
  },
  // Guessing passwords gets slow: at most 20 tries per minute from one address.
  rateLimit: {
    enabled: true,
    window: 60,
    max: Math.max(100, TRIES_PER_MINUTE * 5),
    customRules: {
      '/sign-in/email': { window: 60, max: TRIES_PER_MINUTE },
      '/sign-up/email': { window: 60, max: TRIES_PER_MINUTE },
    },
  },
  user: { modelName: 'users', fields: { name: 'full_name', emailVerified: 'email_verified', ...dates } },
  session: {
    modelName: 'sessions',
    fields: {
      userId: 'user_id',
      expiresAt: 'expires_at',
      ipAddress: 'ip_address',
      userAgent: 'user_agent',
      ...dates,
    },
  },
  account: {
    modelName: 'accounts',
    fields: {
      userId: 'user_id',
      accountId: 'account_id',
      providerId: 'provider_id',
      accessToken: 'access_token',
      refreshToken: 'refresh_token',
      idToken: 'id_token',
      accessTokenExpiresAt: 'access_token_expires_at',
      refreshTokenExpiresAt: 'refresh_token_expires_at',
      ...dates,
    },
  },
  verification: { modelName: 'verifications', fields: { expiresAt: 'expires_at', ...dates } },
  advanced: {
    database: { generateId: 'serial' }, // our tables use INTEGER PRIMARY KEY
    ipAddress: { ipAddressHeaders: ['x-tezga-ip'] }, // set below from the connection, never by the browser
  },
  logger: { level: 'error' },
})

// ---------- Public routes: the only ones a signed-out visitor can call under /api ----------

const OTHER_SITE = 'Kërkesa erdhi nga një faqe tjetër dhe u ndal.'
const MESSAGES = {
  INVALID_EMAIL_OR_PASSWORD: 'Email-i ose fjalëkalimi nuk është i saktë.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Ky email ka llogari. Kyçu, ose përdor një email tjetër.',
  INVALID_ORIGIN: OTHER_SITE,
  MISSING_OR_NULL_ORIGIN: OTHER_SITE,
}

// Hands the request to the library and passes on only its cookies, with errors in our own format.
// The library's answer also contains the session token; the browser gets it only as an
// httpOnly cookie, where no script can read it.
async function callLibrary(req, res, path, body) {
  const headers = fromNodeHeaders(req.headers)
  headers.delete('content-length')
  headers.delete('transfer-encoding')
  headers.set('content-type', 'application/json')
  headers.set('x-tezga-ip', req.ip ?? '127.0.0.1')

  const answer = await auth.handler(
    new Request(new URL(`/api/auth${path}`, APP_URL), {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    }),
  )
  if (!answer.ok) {
    if (answer.status === 429) {
      throw new ApiError(429, 'TOO_MANY_TRIES', 'Shumë prova njëherësh. Prit një minutë dhe provo prapë.')
    }
    const { code } = await answer.json().catch(() => ({}))
    if (answer.status >= 500) throw new Error(`auth${path} answered ${answer.status} ${code ?? ''}`)
    // Our own checks ran first, so what the library can still dislike is an unusual email.
    if (code === 'INVALID_EMAIL' || code === 'VALIDATION_ERROR') throw invalidFields({ email: 'Shkruaj një email të vlefshëm.' })
    throw new ApiError(answer.status, code ?? 'AUTH_ERROR', MESSAGES[code] ?? 'Kërkesa nuk u pranua.')
  }
  for (const cookie of answer.headers.getSetCookie()) res.append('Set-Cookie', cookie)
  res.json({ ok: true })
}

const text = (value) => (typeof value === 'string' ? value.trim() : '')
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const publicAuthRouter = Router()

// Every new account is a customer: name, email and password are the only things read from the request.
publicAuthRouter.post('/sign-up/email', async (req, res) => {
  const name = text(req.body?.name)
  const email = text(req.body?.email)
  const password = req.body?.password
  const fields = {}
  if (name.length < 2 || name.length > 80) fields.name = 'Shkruaj emrin tënd (2–80 shkronja).'
  if (!EMAIL.test(email) || email.length > 254) fields.email = 'Shkruaj një email të vlefshëm.'
  if (typeof password !== 'string' || password.length < PASSWORD_MIN) {
    fields.password = `Fjalëkalimi duhet të ketë të paktën ${PASSWORD_MIN} shenja.`
  } else if (password.length > PASSWORD_MAX) {
    fields.password = `Fjalëkalimi mund të ketë më së shumti ${PASSWORD_MAX} shenja.`
  }
  if (Object.keys(fields).length) throw invalidFields(fields)
  await callLibrary(req, res, '/sign-up/email', { name, email, password, callbackURL: VERIFIED_PAGE })
})

// The link in the "confirm your email" email. Public: the signed token in the link is the proof.
// It always lands on our own page, whatever callbackURL the link carries.
publicAuthRouter.get('/verify-email', async (req, res) => {
  const url = new URL('/api/auth/verify-email', APP_URL)
  url.searchParams.set('token', typeof req.query.token === 'string' ? req.query.token : '')
  url.searchParams.set('callbackURL', VERIFIED_PAGE)
  const headers = fromNodeHeaders(req.headers)
  headers.set('x-tezga-ip', req.ip ?? '127.0.0.1')
  const answer = await auth.handler(new Request(url, { method: 'GET', headers, redirect: 'manual' }))
  for (const cookie of answer.headers.getSetCookie()) res.append('Set-Cookie', cookie)
  const location = answer.headers.get('location') ?? ''
  const ok = answer.status >= 300 && answer.status < 400 && location.replace(APP_URL, '').startsWith(VERIFIED_PAGE)
  res.redirect(ok ? location.replace(APP_URL, '') : `${VERIFIED_PAGE}?error=INVALID_TOKEN`)
})

publicAuthRouter.post('/sign-in/email', async (req, res) => {
  const email = text(req.body?.email)
  const password = req.body?.password
  const fields = {}
  if (!EMAIL.test(email)) fields.email = 'Shkruaj email-in tënd.'
  if (typeof password !== 'string' || !password) fields.password = 'Shkruaj fjalëkalimin.'
  if (Object.keys(fields).length) throw invalidFields(fields)
  await callLibrary(req, res, '/sign-in/email', { email, password })
})

publicAuthRouter.post('/sign-out', (req, res) => callLibrary(req, res, '/sign-out', {}))

// ---------- Closed by default ----------

const userById = db.prepare('SELECT id, full_name, email, email_verified, is_tezga_admin FROM users WHERE id = ?')
const shopsOfUser = db.prepare(
  `SELECT s.slug, s.name, s.status, m.role
     FROM shop_members m JOIN shops s ON s.id = m.shop_id
    WHERE m.user_id = ? ORDER BY s.name`,
)

// The role always comes from the database, so nothing the browser sends can change it.
function loadUser(id) {
  const row = userById.get(id)
  if (!row) return null
  const shops = shopsOfUser.all(id)
  let role = 'customer'
  if (row.is_tezga_admin) role = 'admin'
  else if (shops.some((s) => s.role === 'owner')) role = 'owner'
  else if (shops.length) role = 'staff'
  return { id: row.id, name: row.full_name, email: row.email, email_verified: Boolean(row.email_verified), role, shops }
}

const lastVerificationSent = new Map() // user id -> time, so one click cannot send 100 emails

/** POST /api/me/verify-email: the "confirm your email" email once more. */
export async function resendVerification(req, res) {
  if (req.user.email_verified) throw ruleBroken('ALREADY_VERIFIED', 'Email-i yt është konfirmuar tashmë.')
  const last = lastVerificationSent.get(req.user.id) ?? 0
  if (Date.now() - last < 60_000) {
    throw new ApiError(429, 'TOO_SOON', 'Ta dërguam para pak. Shiko edhe te Spam, ose prit një minutë dhe provo prapë.')
  }
  lastVerificationSent.set(req.user.id, Date.now())
  await auth.api.sendVerificationEmail({ body: { email: req.user.email, callbackURL: VERIFIED_PAGE } })
  res.json({ ok: true, email: req.user.email })
}

/** 401 for everyone without a valid session. Every route after it in app.js has req.user. */
export async function requireSession(req, res, next) {
  const { headers, response } = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
    returnHeaders: true,
  })
  for (const cookie of headers?.getSetCookie() ?? []) res.append('Set-Cookie', cookie)
  const user = response && loadUser(Number(response.user.id))
  if (!user) throw new ApiError(401, 'SIGNED_OUT', 'Kyçu për të vazhduar.')
  req.user = user
  next()
}

export const EVERYONE = ['customer', 'owner', 'staff', 'admin']

/** 403 for signed-in users whose role is not in the list. */
export function allow(...roles) {
  if (!roles.length) throw new Error('allow() needs at least one role')
  return (req, res, next) => {
    if (roles.includes(req.user.role)) return next()
    throw new ApiError(403, 'WRONG_ROLE', 'Llogaria jote nuk ka leje për këtë veprim.')
  }
}

/** 403 when another website tries to change something with this browser's cookie. */
export function sameSiteOnly(req, res, next) {
  const origin = req.get('origin')
  if (req.method === 'GET' || req.method === 'HEAD' || !origin) return next()
  const local = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
  if (origin === new URL(APP_URL).origin || (local && !PRODUCTION)) return next()
  throw new ApiError(403, 'INVALID_ORIGIN', OTHER_SITE)
}
