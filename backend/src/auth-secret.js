// The secret that signs session cookies. It must never be in git, and a fresh clone must still
// start with three commands, so on a developer's computer it is created once and added to
// backend/.env (git-ignored). In production it has to be set by hand.
import { randomBytes } from 'node:crypto'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'

const ENV_PATH = new URL('../.env', import.meta.url)

export function authSecret() {
  if (process.env.BETTER_AUTH_SECRET) return process.env.BETTER_AUTH_SECRET
  if (process.env.NODE_ENV === 'production') {
    throw new Error('BETTER_AUTH_SECRET is missing. Set it before starting in production.')
  }
  const file = existsSync(ENV_PATH) ? readFileSync(ENV_PATH, 'utf8') : ''
  const saved = file.match(/^BETTER_AUTH_SECRET=(\S+)/m)?.[1]
  if (saved) return saved

  const secret = randomBytes(32).toString('base64url')
  appendFileSync(ENV_PATH, `${file && !file.endsWith('\n') ? '\n' : ''}BETTER_AUTH_SECRET=${secret}\n`)
  console.log('Created BETTER_AUTH_SECRET in backend/.env (git-ignored).')
  return secret
}
