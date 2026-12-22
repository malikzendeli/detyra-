// The text of every email Tezga sends. Tone: docs/brand-book.md (direct, warm, local, informal "ti").
// Colours: Terracotta #E4572E, Night Ink #1B2430, Market Cream #FFF6EC. Inline styles, because
// mail apps ignore <style>. Every email also has a plain-text version.
import { escapeHtml as e } from './mail.js'
import { APP_URL } from './paths.js'
import { formatMoney } from './pricing.js'

const INK = '#1B2430'
const CREAM = '#FFF6EC'
const TERRACOTTA = '#E4572E'

function layout({ title, paragraphs, button, extra = '' }) {
  const body = paragraphs.map((p) => `<p style="margin:0 0 14px">${p}</p>`).join('')
  const cta = button
    ? `<p style="margin:22px 0"><a href="${e(button.url)}" style="background:${TERRACOTTA};color:#fff;font-weight:700;text-decoration:none;padding:12px 20px;border-radius:10px;display:inline-block">${e(button.label)}</a></p>`
    : ''
  return `<!doctype html><html lang="sq"><body style="margin:0;background:${CREAM};font:16px/1.5 Inter,Arial,sans-serif;color:${INK}">
<div style="height:8px;background:repeating-linear-gradient(90deg,${TERRACOTTA} 0 24px,#F2A541 24px 48px)"></div>
<div style="max-width:560px;margin:0 auto;padding:28px 20px">
<p style="font:700 22px 'Space Grotesk',Arial,sans-serif;margin:0 0 20px">tezga</p>
<h1 style="font:700 22px/1.3 'Space Grotesk',Arial,sans-serif;margin:0 0 16px">${e(title)}</h1>
${body}${cta}${extra}
<p style="margin:28px 0 0;font-size:13px;color:#6b5f55">Tezga · dyqane të vogla online në Kosovë dhe Maqedoninë e Veriut. Pagesa bëhet te dera, me para në dorë.</p>
</div></body></html>`
}

// The plain-text version: the same paragraphs without tags, with escaped characters turned back.
const plain = (html) => html.replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
const text = (title, lines, button) =>
  [title, '', ...lines.map(plain), ...(button ? ['', `${button.label}: ${button.url}`] : [])].join('\n')

function mail(to, { subject, title = subject, paragraphs, button, extra }) {
  return { to, subject, html: layout({ title, paragraphs, button, extra }), text: text(title, paragraphs, button) }
}

const money = (o, minor) => formatMoney(minor, o.currency)

function orderTable(o) {
  const row = (left, right, strong = false) =>
    `<tr><td style="padding:6px 0;${strong ? 'font-weight:700;' : ''}">${left}</td><td style="padding:6px 0;text-align:right;${strong ? 'font-weight:700;' : ''}">${right}</td></tr>`
  const lines = o.items
    .map((i) => row(`${i.quantity} × ${e(i.product_name)}${i.variant_label ? ` · ${e(i.variant_label)}` : ''}`, money(o, i.line_total)))
    .join('')
  return `<table style="width:100%;border-collapse:collapse;background:#fff;border-radius:12px;padding:12px;margin:8px 0 16px" cellpadding="0" cellspacing="0">
${lines}
${o.discount > 0 ? row('Zbritja', `−${money(o, o.discount)}`) : ''}
${row(`Dërgesa (${e(o.city)})`, o.delivery_price === 0 ? 'falas' : money(o, o.delivery_price))}
${row('Paguan te dera', money(o, o.total), true)}
</table>
<p style="margin:0 0 14px;font-size:14px">${e(o.first_name)} ${e(o.last_name)} · ${e(o.phone)}<br>${e(o.address)}, ${e(o.city)}</p>`
}

const myOrder = (o) => ({ label: 'Shiko porosinë', url: `${APP_URL}/porosite/${o.id}` })
const shopOrder = (o) => ({ label: 'Hape porosinë', url: `${APP_URL}/paneli/porosite/${o.id}` })
const pieces = (o) => o.items.reduce((n, i) => n + i.quantity, 0)

// ---------- Accounts ----------

export const verifyEmail = ({ name, email, url }) =>
  mail(email, {
    subject: 'Konfirmo email-in tënd në Tezga',
    title: `Mirë se erdhe, ${name}!`,
    paragraphs: [
      'Shtyp butonin dhe email-i yt konfirmohet. Lidhja vlen 1 orë.',
      'Nëse po hap dyqan, pa këtë hap s’mund ta publikosh. Nëse nuk u regjistrove ti, thjesht injoroje këtë email.',
    ],
    button: { label: 'Konfirmo email-in', url },
  })

// ---------- To the customer (flow 2) ----------

export const orderPlaced = (o) =>
  mail(o.email, {
    subject: `Porosia ${o.number} u pranua`,
    title: `Faleminderit, ${o.first_name}!`,
    paragraphs: [
      `${e(o.shop_name)} e mori porosinë tënde <strong>${e(o.number)}</strong> dhe të thërret në ${e(o.phone)} për ta konfirmuar.`,
      `Te dera paguan saktësisht <strong>${money(o, o.total)}</strong>, me para në dorë.`,
    ],
    extra: orderTable(o),
    button: myOrder(o),
  })

export const orderConfirmed = (o) =>
  mail(o.email, {
    subject: `Porosia ${o.number} u konfirmua`,
    paragraphs: [
      `${e(o.shop_name)} e konfirmoi porosinë dhe po e përgatit pakon. Të shkruajmë prapë kur të niset.`,
      `Te dera paguan <strong>${money(o, o.total)}</strong>.`,
    ],
    button: myOrder(o),
  })

export const orderShipped = (o) =>
  mail(o.email, {
    subject: `Porosia ${o.number} u nis`,
    paragraphs: [
      `Pakoja jote është te korrieri <strong>${e(o.courier_name)}</strong>.` +
        (o.tracking_code ? ` Kodi i gjurmimit: <strong>${e(o.tracking_code)}</strong>.` : ''),
      `Përgatit <strong>${money(o, o.total)}</strong> për korrierin. Ai të thërret para se të vijë.`,
    ],
    button: myOrder(o),
  })

const WHY = {
  customer: (o) => `E anulove porosinë ${e(o.number)}. S’ke asgjë për të paguar.`,
  shop: (o) => `${e(o.shop_name)} e anuloi porosinë ${e(o.number)}. Arsyeja: ${e(o.cancel_reason)}.`,
  system: (o) => `${e(o.shop_name)} s’e konfirmoi porosinë ${e(o.number)} brenda 72 orëve, prandaj u anulua vetë. Na vjen keq.`,
}

export const orderCancelled = (o) =>
  mail(o.email, {
    subject: `Porosia ${o.number} u anulua`,
    paragraphs: [WHY[o.cancelled_by](o), 'Nëse e do prapë, mund ta porositësh sërish nga dyqani.'],
    button: { label: 'Hape dyqanin', url: `${APP_URL}/d/${o.shop_slug}` },
  })

// ---------- To the shop ----------

export const newOrderForShop = (o, to) =>
  mail(to, {
    subject: `Ke porosi të re: ${o.number}`,
    paragraphs: [
      `${pieces(o)} copë, <strong>${money(o, o.total)}</strong>, ${e(o.city)}. Thirre klientin sot: ${e(o.phone)}.`,
    ],
    extra: orderTable(o),
    button: shopOrder(o),
  })

export const reminderForShop = (o, to) =>
  mail(to, {
    subject: `Porosia ${o.number} pret prej 24 orësh`,
    paragraphs: [
      `${e(o.first_name)} ${e(o.last_name)} (${e(o.city)}) pret ende një telefonatë. Thirre sot: ${e(o.phone)}.`,
      'Pas 72 orësh pa konfirmim, porosia anulohet vetë dhe stoku kthehet.',
    ],
    button: shopOrder(o),
  })

// ---------- Telegram (plain text) ----------

export const telegram = {
  newOrder: (o) =>
    `Ke porosi të re ${o.number}: ${pieces(o)} copë, ${money(o, o.total)}, ${o.city}. Thirre klientin sot: ${o.phone}\n${shopOrder(o).url}`,
  cancelledByCustomer: (o) => `${o.first_name} ${o.last_name} e anuloi porosinë ${o.number}. Stoku u kthye.\n${shopOrder(o).url}`,
  reminder: (o) => `Porosia ${o.number} pret prej 24 orësh. Thirre klientin sot: ${o.phone}\n${shopOrder(o).url}`,
  linked: (shopName) => `Gati! Porositë e reja të ${shopName} vijnë këtu.`,
}
