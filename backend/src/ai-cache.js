// Cache of answers for the internal /ai-test page: if the same notes are sent again with the
// same model and settings, reuse the saved answer instead of paying again.
//
// Safe to share between users only because the answer depends on nothing but the request:
// the key is a hash of everything sent to the model (system prompt, model, effort, notes).
// If a request ever includes something about one user (their shop, their name), that must go
// into the key too, or the answer must not be cached. Never reuse one user's answer for another.
//
// Kept in backend/data/ai-test-cache.json: at most MAX_ENTRIES answers, each for MAX_AGE_DAYS.
import { createHash } from 'node:crypto'
import { readJson, updateJson } from './ai-store.js'

const STORE = 'ai-test-cache'
const MAX_ENTRIES = 200
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

// Spaces and letter case don't change what the seller meant, so "Fustan  Vere" = "fustan vere".
function normalise(text) {
  return text.trim().replace(/\s+/g, ' ').toLowerCase()
}

export function cacheKey({ system, model, effort, text }) {
  return createHash('sha256')
    .update(JSON.stringify({ system, model, effort, text: normalise(text) }))
    .digest('hex')
}

export function getCached(key) {
  const entry = readJson(STORE, {})[key]
  if (!entry || Date.now() - entry.savedAt > MAX_AGE_MS) return null
  updateJson(STORE, {}, (cache) => {
    if (cache[key]) cache[key].hits = (cache[key].hits ?? 0) + 1
  })
  return entry
}

export function saveCached(key, { text, metrics }) {
  updateJson(STORE, {}, (cache) => {
    const now = Date.now()
    for (const k of Object.keys(cache)) if (now - cache[k].savedAt > MAX_AGE_MS) delete cache[k]
    cache[key] = { text, metrics, savedAt: now, hits: 0 }
    const keys = Object.keys(cache)
    if (keys.length > MAX_ENTRIES) {
      keys
        .sort((a, b) => cache[a].savedAt - cache[b].savedAt)
        .slice(0, keys.length - MAX_ENTRIES)
        .forEach((k) => delete cache[k])
    }
  })
}

export function cacheStats() {
  const cache = readJson(STORE, {})
  const entries = Object.values(cache)
  return {
    entries: entries.length,
    hits: entries.reduce((n, e) => n + (e.hits ?? 0), 0),
    savedUsd: entries.reduce((n, e) => n + (e.hits ?? 0) * (e.metrics?.costUsd ?? 0), 0),
  }
}

export function clearCache() {
  updateJson(STORE, {}, (cache) => {
    for (const k of Object.keys(cache)) delete cache[k]
  })
}
