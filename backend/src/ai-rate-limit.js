// Rate limit per user for the internal /ai-test page: at most N AI calls per hour and per day.
// Without it, one person (or one bot, or a stuck loop) can spend the whole monthly budget.
//
// Who is "a user": the signed-in account (only the Tezga admin can open /ai-test). The monthly budget
// (ai-budget.js) still caps everyone together.
//
// Settings live in backend/data/ai-test.json, the call log in backend/data/ai-test-calls.json.
// Only calls that reach the model count; answers served from the cache are free and don't count.
import { readJson, updateJson } from './ai-store.js'

const SETTINGS = 'ai-test'
const CALLS = 'ai-test-calls'
export const DEFAULT_PER_HOUR = 20
export const DEFAULT_PER_DAY = 100
export const MAX_PER_DAY = 10_000
const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

export function userKey(req) {
  return `user:${req.user.id}`
}

export function rateLimits() {
  const s = readJson(SETTINGS, {})
  return {
    perHour: Number.isInteger(s.rateLimitPerHour) ? s.rateLimitPerHour : DEFAULT_PER_HOUR,
    perDay: Number.isInteger(s.rateLimitPerDay) ? s.rateLimitPerDay : DEFAULT_PER_DAY,
  }
}

export function setRateLimits({ perHour, perDay }) {
  updateJson(SETTINGS, {}, (s) => {
    s.rateLimitPerHour = perHour
    s.rateLimitPerDay = perDay
  })
  return rateLimits()
}

function recentCalls(log, user, now) {
  return (log[user] ?? []).filter((t) => now - t < DAY)
}

export function usageFor(user, now = Date.now()) {
  const calls = recentCalls(readJson(CALLS, {}), user, now)
  const { perHour, perDay } = rateLimits()
  return {
    perHour,
    perDay,
    lastHour: calls.filter((t) => now - t < HOUR).length,
    lastDay: calls.length,
  }
}

// Counts one call for this user if it fits, and returns { ok: true }.
// Otherwise returns { ok: false, retryAfterMs, window } and counts nothing.
export function takeCall(user) {
  const now = Date.now()
  const { perHour, perDay } = rateLimits()
  let result
  updateJson(CALLS, {}, (log) => {
    // Drop old entries for everyone, so the file stays small.
    for (const key of Object.keys(log)) {
      log[key] = recentCalls(log, key, now)
      if (!log[key].length) delete log[key]
    }
    const calls = log[user] ?? []
    const inHour = calls.filter((t) => now - t < HOUR)
    if (calls.length >= perDay) {
      result = { ok: false, window: 'day', retryAfterMs: calls[calls.length - perDay] + DAY - now }
    } else if (inHour.length >= perHour) {
      result = { ok: false, window: 'hour', retryAfterMs: inHour[inHour.length - perHour] + HOUR - now }
    } else {
      log[user] = [...calls, now]
      result = { ok: true }
    }
  })
  return result
}
