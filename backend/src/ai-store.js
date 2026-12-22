// Small JSON store for the internal /ai-test page: backend/data/<name>.json (git-ignored).
// Not SQLite on purpose: /ai-test is not a shop feature and keeps nothing in the shop database.
// Reads and writes are synchronous, so two requests can never interleave a read-modify-write.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { DATA_DIR as DATA_PATH } from './paths.js'

const DATA_DIR = pathToFileURL(DATA_PATH + '/')

export function readJson(name, fallback) {
  const file = new URL(`${name}.json`, DATA_DIR)
  try {
    if (existsSync(file)) {
      const data = JSON.parse(readFileSync(file, 'utf8'))
      if (data && typeof data === 'object') return data
    }
  } catch {
    // A broken file falls back to defaults (which are the safe, limited ones).
  }
  return structuredClone(fallback)
}

// Write to a temp file, then rename, so a crash never leaves half a file.
export function writeJson(name, data) {
  mkdirSync(DATA_DIR, { recursive: true })
  const file = new URL(`${name}.json`, DATA_DIR)
  const tmp = new URL(`${name}.json.tmp`, DATA_DIR)
  writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n')
  renameSync(tmp, file)
}

// Read, change, write back. Keeps every field the mutator doesn't touch.
export function updateJson(name, fallback, mutate) {
  const data = readJson(name, fallback)
  mutate(data)
  writeJson(name, data)
  return data
}
