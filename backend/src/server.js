import { app } from './app.js'
import { DB_PATH } from './db.js'
import { mailStatus } from './mail.js'
import { sweepOrders } from './order-flow.js'
import { telegramConfigured } from './telegram.js'

const PORT = Number(process.env.PORT) || 3001
const SWEEP_EVERY_MS = 10 * 60 * 1000 // rule 5: 24 h reminder, 72 h automatic cancel

function sweep() {
  try {
    const { cancelled, reminded } = sweepOrders()
    if (cancelled.length || reminded.length) {
      console.log(`orders: ${cancelled.length} cancelled after 72 h, ${reminded.length} reminder(s) after 24 h`)
    }
  } catch (err) {
    console.error('orders sweep:', err)
  }
}

app.listen(PORT, () => {
  const mail = mailStatus()
  console.log(`Tezga API on http://localhost:${PORT}  (health: /health, db: ${DB_PATH})`)
  console.log(
    `  mail: ${mail.service}${mail.testInbox ? ` → test inbox ${mail.testInbox}` : ''}` +
      ` · telegram: ${telegramConfigured() ? 'on' : 'off'}` +
      ` · AI: ${process.env.ANTHROPIC_API_KEY ? 'on' : 'off'}`,
  )
  sweep()
  setInterval(sweep, SWEEP_EVERY_MS).unref()
})
