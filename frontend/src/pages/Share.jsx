// Flow 3, step 8: "share your shop". Ready text for the Instagram bio and the WhatsApp status.
import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { useLoad } from '../hooks.js'
import { ErrorBox, Notice, Page, ShopTabs, Skeleton } from '../ui.jsx'

export default function Share() {
  const { slug } = useParams()
  const { state } = useLocation()
  const { data, error, reload } = useLoad(`/my-shops/${encodeURIComponent(slug)}`)

  if (error) {
    return (
      <Page title="Ndaje dyqanin">
        <ErrorBox error={error} onRetry={reload} />
      </Page>
    )
  }
  if (!data) {
    return (
      <Page title="Ndaje dyqanin">
        <Skeleton kind="form" rows={2} />
      </Page>
    )
  }

  const { shop } = data
  if (shop.status === 'draft') {
    return (
      <Page title="Ndaje dyqanin">
        <Notice kind="info">Dyqani ende s’është publikuar.</Notice>
        <Link className="btn small" to={`/paneli/${slug}/nisja?hapi=5`}>
          Shko te publikimi
        </Link>
      </Page>
    )
  }

  const texts = [
    {
      id: 'instagram',
      title: 'Bio e Instagram-it',
      hint: 'Kopjoje te “Edit profile → Bio”, dhe linkun te “Links”.',
      text: `🛍️ ${shop.name} · porosit online\n🚚 Dërgesë në gjithë ${shop.country === 'XK' ? 'Kosovën' : 'Maqedoninë'}, paguan te dera\n👇 ${shop.link}`,
    },
    {
      id: 'whatsapp',
      title: 'Statusi i WhatsApp-it',
      hint: 'Ngjite si status, ose dërgoja klientëve që të shkruajnë shpesh.',
      text: `Tani mund të porositësh nga ${shop.name} edhe online! Zgjedh, porosit dhe paguan kur të vjen pakoja. ${shop.link}`,
    },
  ]

  return (
    <Page title="Ndaje dyqanin">
      <ShopTabs slug={slug} />
      {state?.published && (
        <Notice kind="ok">
          <strong>Urime, {shop.name} është online!</strong> Prova falas zgjat 14 ditë. Tani thuaju klientëve.
        </Notice>
      )}
      <p className="share-link appear">
        <a href={shop.link} target="_blank" rel="noreferrer">
          {shop.link}
        </a>
        <CopyButton text={shop.link} label="Kopjo linkun" />
      </p>
      <div className="split">
        {texts.map((t) => (
          <section className="card appear" key={t.id} aria-labelledby={`share-${t.id}`}>
            <h2 id={`share-${t.id}`}>{t.title}</h2>
            <pre className="share-text">{t.text}</pre>
            <p className="field-hint">{t.hint}</p>
            <CopyButton text={t.text} />
          </section>
        ))}
      </div>
    </Page>
  )
}

function CopyButton({ text, label = 'Kopjo tekstin' }) {
  const [copied, setCopied] = useState(null)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
    } catch {
      setCopied(false) // e.g. http on a phone: the text is still there to select by hand
    }
    setTimeout(() => setCopied(null), 2500)
  }
  return (
    <button type="button" className="btn small" onClick={copy} aria-live="polite">
      {copied === true ? 'U kopjua ✓' : copied === false ? 'Zgjidhe me dorë' : label}
    </button>
  )
}
