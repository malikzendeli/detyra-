// Monthly spending limit for the internal /ai-test page, kept in backend/data/ai-test.json.
//
// Rules:
// - The limit is in US dollars per calendar month (UTC). Anthropic bills in dollars.
// - A limit of 0 stops all AI calls.
// - Before a call starts, its worst-case cost is reserved. If spent + reserved + worst case
//   would pass the limit, the call is refused. So the limit is never crossed.
// - After the call, the real cost replaces the reservation.
import { readJson, updateJson } from './ai-store.js'

const STORE = 'ai-test'
export const DEFAULT_LIMIT_USD = 5
export const MAX_LIMIT_USD = 1000
const DEFAULTS = { monthlyLimitUsd: DEFAULT_LIMIT_USD, spentByMonth: {} }

let reservedUsd = 0 // calls running right now

function currentMonth() {
  return new Date().toISOString().slice(0, 7) // "2026-12"
}

function load() {
  const data = readJson(STORE, DEFAULTS)
  return {
    monthlyLimitUsd: Number.isFinite(data.monthlyLimitUsd) ? data.monthlyLimitUsd : DEFAULT_LIMIT_USD,
    spentByMonth: data.spentByMonth && typeof data.spentByMonth === 'object' ? data.spentByMonth : {},
  }
}

export function budgetStatus() {
  const data = load()
  const month = currentMonth()
  const spentUsd = data.spentByMonth[month] ?? 0
  return {
    month,
    limitUsd: data.monthlyLimitUsd,
    spentUsd,
    remainingUsd: Math.max(0, data.monthlyLimitUsd - spentUsd),
    reached: spentUsd >= data.monthlyLimitUsd,
  }
}

export function setMonthlyLimit(limitUsd) {
  updateJson(STORE, DEFAULTS, (data) => {
    data.monthlyLimitUsd = Math.round(limitUsd * 100) / 100
  })
  return budgetStatus()
}

// Returns a release(actualCostUsd) function, or null if the call would pass the limit.
export function reserve(worstCaseUsd) {
  const { limitUsd, spentUsd } = budgetStatus()
  if (spentUsd + reservedUsd + worstCaseUsd > limitUsd) return null
  reservedUsd += worstCaseUsd
  let released = false
  return (actualCostUsd) => {
    if (released) return
    released = true
    reservedUsd = Math.max(0, reservedUsd - worstCaseUsd)
    if (actualCostUsd > 0) {
      updateJson(STORE, DEFAULTS, (data) => {
        const month = currentMonth()
        data.spentByMonth = data.spentByMonth && typeof data.spentByMonth === 'object' ? data.spentByMonth : {}
        data.spentByMonth[month] = (data.spentByMonth[month] ?? 0) + actualCostUsd
      })
    }
  }
}
