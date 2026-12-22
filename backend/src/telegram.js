// Telegram alerts for shop owners (rules-and-flows: "Alerts go through Telegram + email only").
// One bot for all of Tezga: TELEGRAM_BOT_TOKEN in backend/.env, from @BotFather.
//
// Linking without a webhook, so it also works on localhost: the owner opens
// t.me/<bot>?start=<code> and taps Start; Telegram keeps that "/start <code>" message for us, and
// "Kontrollo" reads it with getUpdates. The code says which shop, the message says which chat.
const API = 'https://api.telegram.org'
const TIMEOUT_MS = 8000

const real = {
  configured: () => Boolean(process.env.TELEGRAM_BOT_TOKEN),
  async call(method, body) {
    const res = await fetch(`${API}/bot${process.env.TELEGRAM_BOT_TOKEN}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body ?? {}),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const data = await res.json().catch(() => ({}))
    // The token is part of the address, so it never goes into an error message.
    if (!data.ok) throw new Error(`Telegram ${method} answered ${res.status}: ${data.description ?? 'no answer'}`)
    return data.result
  },
}

let client = real
/** For the tests: { configured(), call(method, body) }. */
export function useTelegram(fake) {
  client = fake ?? real
}

export const telegramConfigured = () => client.configured()

let botName = null
/** The bot's @username, asked from Telegram once. */
export async function botUsername() {
  botName ??= process.env.TELEGRAM_BOT_USERNAME || (await client.call('getMe')).username
  return botName
}

/** Sends a message. Never throws: an alert that fails is logged, the order stays saved. */
export async function sendTelegram(chatId, text) {
  if (!chatId || !client.configured()) return false
  try {
    await client.call('sendMessage', { chat_id: chatId, text, disable_web_page_preview: true })
    return true
  } catch (err) {
    console.error('telegram: message not sent:', err.message)
    return false
  }
}

let nextOffset = 0
/** The "/start <code>" messages that arrived since the last look: [{ code, chatId }]. */
export async function startMessages() {
  const updates = await client.call('getUpdates', { offset: nextOffset, timeout: 0, allowed_updates: ['message'] })
  const found = []
  for (const u of updates) {
    nextOffset = Math.max(nextOffset, u.update_id + 1)
    const match = /^\/start\s+([A-Za-z0-9_-]{6,64})$/.exec(u.message?.text?.trim() ?? '')
    if (match && u.message.chat?.id) found.push({ code: match[1], chatId: String(u.message.chat.id) })
  }
  return found
}
