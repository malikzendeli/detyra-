// Logos and product photos (flow 3). Kept as files in backend/data/uploads/ (git-ignored) and served
// read-only at /uploads/<name>. Only JPEG, PNG and WebP, recognised by their first bytes, never by the
// name the browser gives. SVG is refused on purpose: it can carry scripts.
import { randomBytes } from 'node:crypto'
import { mkdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import express from 'express'
import { ApiError } from './errors.js'
import { UPLOADS_DIR } from './paths.js'

export const MAX_BYTES = 2 * 1024 * 1024
const TYPES = ['image/jpeg', 'image/png', 'image/webp']

/** Reads the request body as raw bytes (only for image types; anything else leaves req.body empty). */
export const imageBody = express.raw({ type: TYPES, limit: MAX_BYTES })

function kind(bytes) {
  if (bytes.length < 12) return null
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg'
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png'
  if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') return 'webp'
  return null
}

/** Saves the image in req.body under a random name and returns its public address, or throws 400. */
export function saveImage(req) {
  const bytes = Buffer.isBuffer(req.body) ? req.body : null
  const ext = bytes && kind(bytes)
  if (!ext) {
    throw new ApiError(400, 'NOT_AN_IMAGE', 'Zgjidh një foto JPEG, PNG ose WebP (deri në 2 MB).')
  }
  mkdirSync(UPLOADS_DIR, { recursive: true })
  const name = `${randomBytes(16).toString('hex')}.${ext}`
  writeFileSync(resolve(UPLOADS_DIR, name), bytes)
  return `/uploads/${name}`
}

/** Deletes an old upload that is no longer used. Only our own /uploads/<name> files. */
export function removeImage(url) {
  if (typeof url !== 'string' || !url.startsWith('/uploads/')) return
  try {
    unlinkSync(resolve(UPLOADS_DIR, basename(url)))
  } catch {
    // already gone
  }
}

/** /uploads/<name>: public, read-only, cached for a long time (a new photo gets a new name). */
export const serveUploads = express.static(UPLOADS_DIR, {
  immutable: true,
  maxAge: '365d',
  index: false,
  dotfiles: 'deny',
  setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
})
