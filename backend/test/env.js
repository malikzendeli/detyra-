// Imported first by every test file, before any code of src/: everything goes to a temporary folder,
// email stays in memory, and the AI and Telegram are fakes (see helpers.js). A test run never sends
// a real email, never pays for an AI call and never touches backend/data or backend/.env.
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export const TEST_DIR = mkdtempSync(join(tmpdir(), 'tezga-test-'))

Object.assign(process.env, {
  NODE_ENV: 'test',
  DATA_DIR: TEST_DIR,
  DB_PATH: join(TEST_DIR, 'test.db'),
  ENV_FILE: join(TEST_DIR, '.env'),
  BETTER_AUTH_SECRET: 'only-for-tests-0123456789-0123456789',
  MAIL_TRANSPORT: 'memory',
  APP_URL: 'http://localhost:5173',
  // Not a real key: with the fake client in place nothing goes to Anthropic, and if it ever did, it would be refused.
  ANTHROPIC_API_KEY: 'sk-ant-test-not-a-real-key-000000000000',
  AUTH_TRIES_PER_MINUTE: '1000',
  AI_FIRST_TEXT_MS: '300',
  AI_TOTAL_MS: '2000',
})
delete process.env.RESEND_API_KEY
delete process.env.SMTP_HOST
delete process.env.TELEGRAM_BOT_TOKEN
delete process.env.MAIL_TEST_INBOX
delete process.env.AI_MODEL
