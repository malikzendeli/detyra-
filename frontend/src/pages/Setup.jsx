// Flow 3, steps 4–7: the wizard. Logo → delivery (the currency is set by the country) → products →
// Telegram → publish. After publishing, the same page is the shop's settings.
import { lazy, Suspense, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { post, put, upload } from '../api.js'
import { useAuth } from '../auth.jsx'
import { day, moneyInput, parseMoney } from '../format.js'
import { shrinkImage } from '../image.js'
import { useLoad } from '../hooks.js'
import { ErrorBox, Field, Notice, Page, ShopTabs, Skeleton, VerifyEmail } from '../ui.jsx'

const ProductForm = lazy(() => import('./ProductForm.jsx'))

const STEPS = ['Logo', 'Dërgesa', 'Produktet', 'Telegram', 'Publiko']
const SUGGESTED = {
  XK: ['Prishtinë', 'Prizren', 'Pejë', 'Ferizaj', 'Gjakovë', 'Gjilan', 'Mitrovicë'],
  MK: ['Shkup', 'Tetovë', 'Gostivar', 'Kumanovë', 'Strugë', 'Kërçovë'],
}

export default function Setup() {
  const { slug } = useParams()
  return <SetupOf key={slug} slug={slug} />
}

function SetupOf({ slug }) {
  const { data, error, reload } = useLoad(`/my-shops/${encodeURIComponent(slug)}`)
  const [fresh, setFresh] = useState(null) // the shop as the last save returned it
  const [params, setParams] = useSearchParams()
  const at = Math.min(STEPS.length, Math.max(1, Number(params.get('hapi')) || 1))
  const go = (n) => setParams({ hapi: String(n) }, { replace: true })

  if (error) {
    return (
      <Page title="Dyqani">
        <ErrorBox error={error} onRetry={reload} />
      </Page>
    )
  }
  if (!data) {
    return (
      <Page title="Dyqani">
        <Skeleton kind="form" />
      </Page>
    )
  }
  const shop = fresh ?? data.shop
  const props = { shop, slug, onSaved: setFresh, next: () => go(at + 1) }

  return (
    <Page title={shop.status === 'draft' ? `Hape ${shop.name}` : shop.name}>
      <ShopTabs slug={slug} />
      <VerifyEmail />
      <ol className="steps wizard" aria-label="Hapat e dyqanit">
        {STEPS.map((name, i) => {
          const done = [shop.checklist.logo, shop.checklist.delivery, shop.checklist.products, shop.checklist.telegram, shop.checklist.published][i]
          return (
            <li key={name} className={done ? 'done' : undefined} aria-current={i + 1 === at ? 'step' : undefined}>
              <button type="button" onClick={() => go(i + 1)}>
                <span className="step-no" aria-hidden="true">
                  {done ? '✓' : i + 1}
                </span>
                {name}
              </button>
            </li>
          )
        })}
      </ol>
      <div className="wizard-step appear" key={at}>
        {at === 1 && <LogoStep {...props} />}
        {at === 2 && <DeliveryStep {...props} />}
        {at === 3 && <ProductsStep {...props} />}
        {at === 4 && <TelegramStep {...props} />}
        {at === 5 && <PublishStep {...props} />}
      </div>
    </Page>
  )
}

function Next({ onClick, label = 'Vazhdo', busy }) {
  return (
    <button type="button" className="btn" disabled={busy} onClick={onClick}>
      {label} →
    </button>
  )
}

// ---------- 1. Logo ----------

function LogoStep({ shop, slug, onSaved, next }) {
  const [state, setState] = useState({})
  async function pick(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setState({ busy: true })
    try {
      const blob = await shrinkImage(file, 512)
      const { shop: saved } = await upload(`/my-shops/${slug}/logo`, blob)
      onSaved(saved)
      setState({ ok: true })
    } catch (err) {
      setState({ error: err.message })
    }
  }
  return (
    <section className="card narrow-wide">
      <h2>Logoja e dyqanit</h2>
      <p className="lead">Klientët e shohin lart në dyqan. Mund ta shtosh edhe më vonë.</p>
      <div className="photo-pick">
        <div className="photo-preview round" aria-hidden="true">
          {shop.logo_url ? <img src={shop.logo_url} alt="" width="96" height="96" /> : <span>{shop.name[0]}</span>}
        </div>
        <div className="field">
          <label htmlFor="f-logo">{shop.logo_url ? 'Ndrysho logon' : 'Zgjidh logon'}</label>
          <input id="f-logo" type="file" accept="image/jpeg,image/png,image/webp" disabled={state.busy} onChange={pick} />
          <p className={state.error ? 'field-error' : 'field-hint'}>{state.error ?? (state.busy ? 'Duke e ngarkuar…' : 'JPEG, PNG ose WebP.')}</p>
        </div>
      </div>
      {state.ok && <Notice kind="ok">Logoja u ruajt.</Notice>}
      <div className="actions">
        <Next onClick={next} label={shop.logo_url ? 'Vazhdo' : 'Më vonë'} />
      </div>
    </section>
  )
}

// ---------- 2. Delivery (rule 8) ----------

function DeliveryStep({ shop, slug, onSaved, next }) {
  const [rows, setRows] = useState(() =>
    shop.cities.length
      ? shop.cities.map((c) => ({ city: c.city, price: moneyInput(c.price) }))
      : SUGGESTED[shop.country].map((city) => ({ city, price: '' })),
  )
  const [other, setOther] = useState(moneyInput(shop.other_cities_delivery_price))
  const [free, setFree] = useState(moneyInput(shop.free_delivery_threshold))
  const [errors, setErrors] = useState({})
  const [state, setState] = useState({})
  const sign = shop.currency === 'EUR' ? '€' : 'den'

  async function save() {
    const found = {}
    // A city without a price is not sent: it gets the "other cities" price. `row` keeps the place on screen for errors.
    const filled = rows.map((r, row) => ({ ...r, row })).filter((r) => r.price.trim())
    const cities = filled.map((r) => {
      const price = parseMoney(r.price)
      if (r.city.trim().length < 2) found[`cities.${r.row}.city`] = 'Shkruaj qytetin.'
      if (price === null) found[`cities.${r.row}.price`] = 'P.sh. 2,50'
      return { city: r.city.trim(), price }
    })
    const otherPrice = parseMoney(other)
    if (otherPrice === null) found.other_cities_delivery_price = 'Shkruaj çmimin për qytetet e tjera.'
    const threshold = free.trim() ? parseMoney(free) : null
    if (free.trim() && threshold === null) found.free_delivery_threshold = 'Shkruaj një shumë, ose lëre bosh.'
    setErrors(found)
    if (Object.keys(found).length) return
    setState({ busy: true })
    try {
      const { shop: saved } = await put(`/my-shops/${slug}`, {
        cities, other_cities_delivery_price: otherPrice, free_delivery_threshold: threshold,
      })
      onSaved(saved)
      setState({})
      next()
    } catch (err) {
      // The API counts only the cities it got; put each error back on its row.
      const fields = {}
      for (const [key, text] of Object.entries(err.fields ?? {})) {
        const m = key.match(/^cities\.(\d+)\.(\w+)$/)
        fields[m ? `cities.${filled[m[1]]?.row}.${m[2]}` : key] = text
      }
      setErrors(fields)
      setState({ error: err.message })
    }
  }

  const setRow = (i, key) => (e) => setRows(rows.map((r, j) => (j === i ? { ...r, [key]: e.target.value } : r)))

  return (
    <section className="card narrow-wide">
      <h2>Dërgesa</h2>
      <p className="lead">
        Çmimet janë në <strong>{shop.currency === 'EUR' ? 'euro (€)' : 'denarë (den)'}</strong>, sipas shtetit të dyqanit. Qyteti pa çmim
        merr çmimin e qyteteve të tjera.
      </p>
      {state.error && <Notice>{state.error}</Notice>}
      <ul className="city-rows">
        {rows.map((r, i) => (
          <li key={i}>
            <Field label="Qyteti" name={`city-${i}`} value={r.city} error={errors[`cities.${i}.city`]} onChange={setRow(i, 'city')} />
            <Field label={`Çmimi (${sign})`} name={`price-${i}`} inputMode="decimal" value={r.price} error={errors[`cities.${i}.price`]} onChange={setRow(i, 'price')} />
            <button type="button" className="link-btn" aria-label={`Hiqe ${r.city || 'qytetin'}`} onClick={() => setRows(rows.filter((_, j) => j !== i))}>
              Hiqe
            </button>
          </li>
        ))}
      </ul>
      <p>
        <button type="button" className="btn small plain" onClick={() => setRows([...rows, { city: '', price: '' }])}>
          + Qytet
        </button>
      </p>
      <div className="two">
        <Field label={`Qytetet e tjera (${sign})`} name="other" inputMode="decimal" value={other} error={errors.other_cities_delivery_price} onChange={(e) => setOther(e.target.value)} />
        <Field
          label={`Falas nga (${sign})`}
          name="free"
          inputMode="decimal"
          hint="Bosh = dërgesa s’është kurrë falas."
          value={free}
          error={errors.free_delivery_threshold}
          onChange={(e) => setFree(e.target.value)}
        />
      </div>
      <div className="actions">
        <Next onClick={save} label={state.busy ? 'Duke ruajtur…' : 'Ruaj dhe vazhdo'} busy={state.busy} />
      </div>
    </section>
  )
}

// ---------- 3. Products ----------

function ProductsStep({ shop, slug, onSaved, next }) {
  const [added, setAdded] = useState([])
  return (
    <section>
      <p className="lead">
        Shto të paktën një produkt me stok. Më vonë i menaxhon te <Link to={`/paneli/${slug}/produktet`}>Produktet</Link>.
      </p>
      {added.length > 0 && (
        <Notice kind="ok">
          U shtuan: {added.join(', ')}. Shto edhe një, ose vazhdo.
        </Notice>
      )}
      <Suspense fallback={<Skeleton kind="form" />}>
        <ProductForm
          slug={slug}
          currency={shop.currency}
          onSaved={(p) => {
            setAdded((a) => [...a, p.name_sq])
            if (p.variants.some((v) => v.stock > 0)) onSaved({ ...shop, checklist: { ...shop.checklist, products: true } })
          }}
        />
      </Suspense>
      <div className="actions after-form">
        <Next onClick={next} label={shop.checklist.products ? 'Vazhdo' : 'Më vonë'} />
      </div>
    </section>
  )
}

// ---------- 4. Telegram ----------

function TelegramStep({ shop, slug, onSaved, next }) {
  const [link, setLink] = useState(null)
  const [state, setState] = useState({})

  async function start() {
    setState({ busy: true })
    try {
      setLink((await post(`/my-shops/${slug}/telegram`, {})).url)
      setState({})
    } catch (err) {
      setState({ error: err.message })
    }
  }
  async function check() {
    setState({ busy: true })
    try {
      onSaved((await post(`/my-shops/${slug}/telegram/check`, {})).shop)
      setState({ ok: true })
    } catch (err) {
      setState({ error: err.message })
    }
  }

  return (
    <section className="card narrow-wide">
      <h2>Njoftimet në Telegram</h2>
      <p className="lead">Çdo porosi e re të vjen në telefon menjëherë. Pa Telegram, të vjen vetëm me email.</p>
      {state.error && <Notice>{state.error}</Notice>}
      {shop.telegram.linked || state.ok ? (
        <Notice kind="ok">Telegram është i lidhur. Porositë e reja vijnë aty.</Notice>
      ) : !shop.telegram.available ? (
        <Notice kind="info">Telegram nuk është lidhur në këtë server. Kaloje këtë hap: porositë të vijnë me email.</Notice>
      ) : !link ? (
        <button type="button" className="btn small" disabled={state.busy} onClick={start}>
          Lidhe Telegram-in
        </button>
      ) : (
        <ol className="how">
          <li>
            <a className="btn small" href={link} target="_blank" rel="noreferrer">
              Hape bot-in në Telegram
            </a>
          </li>
          <li>Shtyp <strong>Start</strong> te bot-i.</li>
          <li>
            Kthehu këtu dhe{' '}
            <button type="button" className="btn small plain" disabled={state.busy} onClick={check}>
              {state.busy ? 'Duke kontrolluar…' : 'Kontrollo'}
            </button>
          </li>
        </ol>
      )}
      <div className="actions after-form">
        <Next onClick={next} label={shop.telegram.linked || state.ok ? 'Vazhdo' : 'Më vonë'} />
      </div>
    </section>
  )
}

// ---------- 5. Publish (rule 11: 14-day trial) ----------

function PublishStep({ shop, slug, onSaved }) {
  const { refresh } = useAuth()
  const navigate = useNavigate()
  const [state, setState] = useState({})
  const c = shop.checklist

  async function publish() {
    setState({ busy: true })
    try {
      onSaved((await post(`/my-shops/${slug}/publish`, {})).shop)
      await refresh() // the panel menu now shows "Ndaje"
      navigate(`/paneli/${slug}/ndaj`, { state: { published: true } })
    } catch (err) {
      setState({ error: err.message })
    }
  }

  if (c.published) {
    return (
      <section className="card narrow-wide">
        <h2>Dyqani është online</h2>
        <p>
          <a href={shop.link}>{shop.address}</a>
          {shop.status === 'trial' && shop.trial_ends_at && <> · prova falas deri më {day(shop.trial_ends_at)}</>}
        </p>
        <Link className="btn small" to={`/paneli/${slug}/ndaj`}>
          Ndaje në Instagram dhe WhatsApp
        </Link>
      </section>
    )
  }

  const items = [
    [c.email_verified, 'Email-i i konfirmuar', true],
    [c.products, 'Të paktën një produkt me stok', true],
    [c.delivery, 'Çmimet e dërgesës', false],
    [c.logo, 'Logoja', false],
    [c.telegram, 'Telegram', false],
  ]
  return (
    <section className="card narrow-wide">
      <h2>Publiko dyqanin</h2>
      <p className="lead">Pas publikimit fillon prova 14-ditore falas. Klientët porosisin dhe paguajnë te dera.</p>
      <ul className="checklist">
        {items.map(([done, label, needed]) => (
          <li key={label} className={done ? 'done' : needed ? 'needed' : undefined}>
            {done ? '✓' : needed ? '!' : '·'} {label}
            {!done && !needed && <small> (mund ta bësh më vonë)</small>}
          </li>
        ))}
      </ul>
      {state.error && <Notice>{state.error}</Notice>}
      <button type="button" className="btn" disabled={state.busy} onClick={publish}>
        {state.busy ? 'Duke publikuar…' : 'Publiko'}
      </button>
      {(!c.email_verified || !c.products) && (
        <p className="field-hint after-form">Duhen dy të parat. E konfirmove email-in në një dritare tjetër? Shtyp Publiko gjithsesi.</p>
      )}
    </section>
  )
}
