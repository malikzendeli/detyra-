// Money is stored in minor units (1500 = 15.00 €) and always shown in the shop's own currency (rule 10).
export function money(minor, currency) {
  const amount = minor % 100 === 0 ? String(minor / 100) : (minor / 100).toFixed(2).replace('.', ',')
  return currency === 'EUR' ? `${amount} €` : `${amount} den`
}

/** 07.12.2026, 09:57. Browsers have no Albanian date format, so this uses the German one, which looks the same. */
export const dateTime = (iso) =>
  new Date(iso).toLocaleString('de', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/** "12,50", "12.5", "12" -> 1250 (minor units). Null when it is not a price. */
export function parseMoney(text) {
  const clean = String(text).trim().replace(/\s/g, '').replace(',', '.')
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(clean)) return null
  return Math.round(Number(clean) * 100)
}

/** 1250 -> "12,50", 1200 -> "12": what a price input shows. */
export const moneyInput = (minor) =>
  minor === null || minor === undefined ? '' : minor % 100 === 0 ? String(minor / 100) : (minor / 100).toFixed(2).replace('.', ',')

export const currencySign = (currency) => (currency === 'EUR' ? '€' : 'den')

/** 21.12.2026: a day without the time. */
export const day = (iso) => new Date(iso).toLocaleDateString('de', { day: '2-digit', month: '2-digit', year: 'numeric' })
