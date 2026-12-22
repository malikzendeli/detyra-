// Call log for AI: one line per model call (and per call that was blocked or served from cache).
// "What you do not log, you cannot explain." Review it weekly in the first month.
//
// File: backend/data/ai-calls.ndjson (git-ignored), one JSON object per line, append-only.
// We log who, which feature, model, tokens, cost, time and outcome. We do NOT log the seller's
// notes or the answer: only their length. The log is for cost and quality, not for reading content.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { DATA_DIR } from './paths.js'

const FILE = resolve(DATA_DIR, 'ai-calls.ndjson')

// outcome: ok | cache | error | stopped | blocked_budget | blocked_rate
export function logCall(entry) {
  try {
    mkdirSync(DATA_DIR, { recursive: true })
    appendFileSync(FILE, JSON.stringify({ at: new Date().toISOString(), ...entry }) + '\n')
  } catch (err) {
    // Logging must never break the feature, but it must not fail silently either.
    console.error('AI call log: could not write entry:', err.message)
  }
}

export function readLog({ days = 7 } = {}) {
  if (!existsSync(FILE)) return []
  const since = Date.now() - days * 24 * 60 * 60 * 1000
  return readFileSync(FILE, 'utf8')
    .split('\n')
    .filter(Boolean)
    .flatMap((line) => {
      try {
        return [JSON.parse(line)]
      } catch {
        return [] // a half-written line is skipped, not fatal
      }
    })
    .filter((e) => Date.parse(e.at) >= since)
}

export function summarise(entries) {
  const calls = entries.filter((e) => e.outcome === 'ok' || e.outcome === 'error' || e.outcome === 'stopped')
  const ok = entries.filter((e) => e.outcome === 'ok')
  const byModel = {}
  for (const e of calls) {
    const m = (byModel[e.servedBy ?? e.model] ??= { calls: 0, costUsd: 0, totalMs: 0, ok: 0 })
    m.calls += 1
    m.costUsd += e.costUsd ?? 0
    if (e.outcome === 'ok') {
      m.ok += 1
      m.totalMs += e.totalMs ?? 0
    }
  }
  for (const m of Object.values(byModel)) m.avgMs = m.ok ? m.totalMs / m.ok : null
  return {
    modelCalls: calls.length,
    ok: ok.length,
    errors: entries.filter((e) => e.outcome === 'error').length,
    stopped: entries.filter((e) => e.outcome === 'stopped').length,
    fromCache: entries.filter((e) => e.outcome === 'cache').length,
    blocked: entries.filter((e) => e.outcome?.startsWith('blocked')).length,
    costUsd: calls.reduce((n, e) => n + (e.costUsd ?? 0), 0),
    inputTokens: calls.reduce((n, e) => n + (e.inputTokens ?? 0), 0),
    outputTokens: calls.reduce((n, e) => n + (e.outputTokens ?? 0), 0),
    avgMs: ok.length ? ok.reduce((n, e) => n + (e.totalMs ?? 0), 0) / ok.length : null,
    users: new Set(entries.map((e) => e.user)).size,
    byModel,
  }
}
