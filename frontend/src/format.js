// Money is stored in minor units (1500 = 15.00 €) and always shown in the shop's own currency (rule 10).
export function money(minor, currency) {
  const amount = minor % 100 === 0 ? String(minor / 100) : (minor / 100).toFixed(2).replace('.', ',')
  return currency === 'EUR' ? `${amount} €` : `${amount} den`
}

/** 07.12.2026, 09:57. Browsers have no Albanian date format, so this uses the German one, which looks the same. */
export const dateTime = (iso) =>
  new Date(iso).toLocaleString('de', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
