// Sends email. Which service is chosen by backend/.env (see .env.example and docs/integrations.md):
//   RESEND_API_KEY        -> Resend (https://resend.com), over its HTTP API
//   SMTP_HOST (+ user...) -> any SMTP service: Brevo, Mailtrap, Gmail, ...
//   nothing               -> "outbox": the email is saved as an .html file in backend/data/outbox/
// MAIL_TRANSPORT=resend|smtp|outbox|memory picks one by hand ("memory" is for the tests).
//
// While developing, nothing goes to real people: every email goes to MAIL_TEST_INBOX instead, with
// the real address written at the top. Without MAIL_TEST_INBOX a real service is not used at all.
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { DATA_DIR } from './paths.js'

const PRODUCTION = process.env.NODE_ENV === 'production'
const FROM = process.env.MAIL_FROM || 'Tezga <onboarding@resend.dev>'
const TIMEOUT_MS = 10_000

/** Emails kept by the "memory" transport, newest last. Only the tests read it. */
export const sentMail = []

function chooseTransport() {
  const wanted = process.env.MAIL_TRANSPORT
  if (wanted === 'memory') return memory
  if (wanted === 'outbox') return outbox
  const real =
    wanted === 'resend' || (!wanted && process.env.RESEND_API_KEY) ? resend
    : wanted === 'smtp' || (!wanted && process.env.SMTP_HOST) ? smtp
    : null
  if (!real) {
    if (PRODUCTION) console.error('mail: no mail service is set (RESEND_API_KEY or SMTP_HOST). Emails are only saved.')
    return outbox
  }
  if (!PRODUCTION && !process.env.MAIL_TEST_INBOX) {
    console.warn('mail: MAIL_TEST_INBOX is empty, so emails are saved to data/outbox/ instead of sent.')
    return outbox
  }
  return real
}

let transport = null
let muted = false

/** For the seed script: create test users without sending them anything. */
export function muteMail(value = true) {
  muted = value
}

/** For the tests: use a fake. */
export function useTransport(fake) {
  transport = fake
}

export function mailStatus() {
  const t = transport ?? chooseTransport()
  return { service: t.name, testInbox: PRODUCTION ? null : (process.env.MAIL_TEST_INBOX || null) }
}

/**
 * Sends one email. Never throws: an email that fails is logged, and the action that sent it
 * (an order, a status change) stays done. Returns true when it was handed to the service.
 */
export async function sendMail({ to, subject, html, text }) {
  if (muted) return false
  transport ??= chooseTransport()
  let message = { from: FROM, to, subject, html, text }
  // In development the real recipient never gets it; the test inbox does.
  if (!PRODUCTION && process.env.MAIL_TEST_INBOX && transport !== memory) {
    const note = `Në punë (development): ky email ishte për ${to}.`
    message = {
      ...message,
      to: process.env.MAIL_TEST_INBOX,
      subject: `[test → ${to}] ${subject}`,
      html: `<p style="font:13px sans-serif;color:#7a6a5a">${escapeHtml(note)}</p>${html}`,
      text: `${note}\n\n${text}`,
    }
  }
  try {
    await transport.send(message)
    return true
  } catch (err) {
    console.error(`mail (${transport.name}): "${subject}" to ${to} failed:`, err.message)
    return false
  }
}

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
}

// ---------- Transports ----------

const memory = {
  name: 'memory',
  send(message) {
    sentMail.push({ ...message, at: new Date().toISOString() })
  },
}

const outbox = {
  name: 'outbox',
  send(message) {
    const dir = resolve(DATA_DIR, 'outbox')
    mkdirSync(dir, { recursive: true })
    const name = `${new Date().toISOString().replace(/[:.]/g, '-')}-${message.subject.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 40)}.html`
    const head = `<p style="font:13px monospace">To: ${escapeHtml(message.to)}<br>Subject: ${escapeHtml(message.subject)}</p><hr>`
    writeFileSync(resolve(dir, name), head + message.html)
    console.log(`mail: saved (not sent) data/outbox/${name}`)
  },
}

const resend = {
  name: 'resend',
  async send(message) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(message),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!res.ok) throw new Error(`Resend answered ${res.status}: ${(await res.text()).slice(0, 200)}`)
  },
}

let smtpClient = null
const smtp = {
  name: 'smtp',
  async send(message) {
    if (!smtpClient) {
      const { default: nodemailer } = await import('nodemailer')
      const port = Number(process.env.SMTP_PORT) || 587
      smtpClient = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port,
        secure: port === 465,
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
        connectionTimeout: TIMEOUT_MS,
        greetingTimeout: TIMEOUT_MS,
        socketTimeout: TIMEOUT_MS,
      })
    }
    await smtpClient.sendMail(message)
  },
}
