// Where Tezga keeps its files. Tests point all of them to a temporary folder, so a test run never
// touches the real database, AI limits, uploaded photos or backend/.env.
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const backend = fileURLToPath(new URL('..', import.meta.url))

/** backend/data: the database, AI limits and log, uploaded photos, saved emails. Git-ignored. */
export const DATA_DIR = resolve(process.env.DATA_DIR ?? resolve(backend, 'data'))

/** backend/.env: secrets. Git-ignored. */
export const ENV_FILE = resolve(process.env.ENV_FILE ?? resolve(backend, '.env'))

/** Logos and product photos, served at /uploads. */
export const UPLOADS_DIR = resolve(DATA_DIR, 'uploads')

/** The address people type in the browser. Links in emails start with it. */
export const APP_URL = (process.env.APP_URL ?? 'http://localhost:5173').replace(/\/$/, '')
