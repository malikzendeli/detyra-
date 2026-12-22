// Flow 3, steps 1–2: a seller creates the account, then the shop (name, address, country, phone).
import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { api, post } from '../api.js'
import { useAuth } from '../auth.jsx'
import { Icon } from '../icons.jsx'
import { Field, Notice, Page, PageSkeleton, Steps } from '../ui.jsx'

const STEPS = ['Llogaria', 'Dyqani', 'Hapat']
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function SellerStart() {
  const { user } = useAuth()
  if (user === undefined) return <PageSkeleton kind="form" />
  const own = user?.shops.find((s) => s.role === 'owner')
  if (own) return <Navigate to={`/paneli/${own.slug}/nisja`} replace />
  if (user && user.role !== 'customer') {
    return (
      <Page title="Hap dyqanin">
        <Notice kind="info">Kjo llogari punon tashmë në një dyqan. Për dyqan tëndin, dil dhe hap llogari me një email tjetër.</Notice>
      </Page>
    )
  }
  return (
    <Page title="Hap dyqanin" sub="14 ditë falas, pa kartelë. Klientët paguajnë te dera, me para në dorë.">
      <Steps at={user ? 2 : 1} names={STEPS} label="Hapat e hapjes së dyqanit" />
      <div className="start">
        {user ? <ShopForm /> : <AccountForm />}
        <aside className="start-why" aria-label="Çfarë merr">
          <h2>Çfarë merr</h2>
          <ul>
            <li>
              <Icon name="globe" />
              <span>
                <strong>Faqen tënde</strong> me adresën emri.tezga.shop, në shqip, maqedonisht dhe anglisht.
              </span>
            </li>
            <li>
              <Icon name="cash" />
              <span>
                <strong>Pagesë në dorëzim</strong> me çmim dërgese për çdo qytet.
              </span>
            </li>
            <li>
              <Icon name="bell" />
              <span>
                <strong>Çdo porosi në telefon</strong>, me email dhe në Telegram.
              </span>
            </li>
          </ul>
          <p className="field-hint">15 € në muaj pas provës. Pa komision për porosi.</p>
        </aside>
      </div>
    </Page>
  )
}

function AccountForm() {
  const { refresh } = useAuth()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    const found = {}
    if (form.name.trim().length < 2) found.name = 'Shkruaj emrin tënd.'
    if (!EMAIL.test(form.email.trim())) found.email = 'Shkruaj një email të vlefshëm, p.sh. era@gmail.com.'
    if (form.password.length < 8) found.password = 'Fjalëkalimi duhet të ketë të paktën 8 shenja.'
    setErrors(found)
    setProblem('')
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      await post('/auth/sign-up/email', form)
      await refresh() // now a customer: the shop form shows
    } catch (err) {
      setErrors(err.fields)
      setProblem(err.message)
      setBusy(false)
    }
  }

  const field = (name) => ({
    name,
    value: form[name],
    error: errors[name],
    onChange: (e) => {
      setForm({ ...form, [name]: e.target.value })
      setErrors({ ...errors, [name]: undefined })
    },
  })

  return (
    <form className="card now start-form appear" onSubmit={submit} noValidate>
      {problem && <Notice>{problem}</Notice>}
      <Field label="Emri dhe mbiemri" autoComplete="name" maxLength={80} {...field('name')} />
      <Field label="Email" type="email" autoComplete="email" hint="Këtu të vjen konfirmimi dhe çdo porosi e re." {...field('email')} />
      <Field label="Fjalëkalimi" type="password" autoComplete="new-password" hint="Të paktën 8 shenja." maxLength={128} {...field('password')} />
      <button className="btn" disabled={busy}>
        {busy ? 'Prit pak…' : 'Vazhdo'}
      </button>
      <p className="after-form">
        Ke llogari? <Link to="/kycu?next=/hap-dyqan">Kyçu</Link>
      </p>
    </form>
  )
}

/** "Butiku i Erës" -> "butiku-i-eres": the address suggested from the name. */
function slugify(name) {
  return name
    .toLowerCase()
    .replace(/ë/g, 'e')
    .replace(/ç/g, 'c')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30)
    .replace(/-+$/, '')
}

function ShopForm() {
  const { refresh } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', slug: '', country: 'XK', phone: '' })
  const [slugEdited, setSlugEdited] = useState(false)
  const [check, setCheck] = useState(null) // { slug, available, reason }
  const [errors, setErrors] = useState({})
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  // The address is checked while typing, a moment after the last key.
  useEffect(() => {
    if (form.slug.length < 3) return
    let old = false
    const timer = setTimeout(() => {
      api(`/shop-address/${encodeURIComponent(form.slug)}`).then(
        (answer) => old || setCheck(answer),
        () => {}, // the check is only a help: the back end checks again on save
      )
    }, 300)
    return () => {
      old = true
      clearTimeout(timer)
    }
  }, [form.slug])
  const shown = check?.slug === form.slug ? check : null

  function change(name, value) {
    const next = { ...form, [name]: value }
    if (name === 'name' && !slugEdited) next.slug = slugify(value)
    if (name === 'slug') {
      next.slug = value.toLowerCase().replace(/\s+/g, '-')
      setSlugEdited(true)
    }
    setForm(next)
    setErrors({ ...errors, [name]: undefined, ...(name === 'name' && { slug: undefined }) })
  }

  async function submit(e) {
    e.preventDefault()
    const found = {}
    if (form.name.trim().length < 2) found.name = 'Shkruaj emrin e dyqanit.'
    if (form.slug.length < 3) found.slug = 'Zgjidh adresën e dyqanit (3–30 shenja).'
    else if (shown && !shown.available) found.slug = shown.reason
    if (!/^(\+|00)38[39]/.test(form.phone.replace(/\s/g, ''))) found.phone = 'Shkruaj numrin me +383 ose +389, p.sh. +383 44 123 456.'
    setErrors(found)
    setProblem('')
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      const { shop } = await post('/my-shops', form)
      await refresh() // now the owner of this shop
      navigate(`/paneli/${shop.slug}/nisja`, { replace: true })
    } catch (err) {
      setErrors(err.fields)
      setProblem(err.message)
      setBusy(false)
    }
  }

  return (
    <form className="card now start-form appear" onSubmit={submit} noValidate>
      {problem && <Notice>{problem}</Notice>}
      <Field
        label="Emri i dyqanit"
        name="name"
        maxLength={60}
        placeholder="p.sh. Butiku Era"
        value={form.name}
        error={errors.name}
        onChange={(e) => change('name', e.target.value)}
      />
      <Field
        label="Adresa e dyqanit"
        name="slug"
        maxLength={30}
        autoCapitalize="none"
        spellCheck={false}
        value={form.slug}
        error={errors.slug ?? (shown && !shown.available ? shown.reason : undefined)}
        hint={form.slug ? `${form.slug}.tezga.shop${shown?.available ? ': e lirë' : ''}` : 'Shkronja, numra dhe vizë (-).'}
        onChange={(e) => change('slug', e.target.value)}
      />
      <fieldset className="field choice">
        <legend>Shteti</legend>
        {[
          ['XK', 'Kosovë', 'çmimet në €'],
          ['MK', 'Maqedoni e Veriut', 'çmimet në den'],
        ].map(([value, label, note]) => (
          <label key={value}>
            <input type="radio" name="country" value={value} checked={form.country === value} onChange={() => change('country', value)} />
            {label} <small>{note}</small>
          </label>
        ))}
      </fieldset>
      <Field
        label="Telefoni i dyqanit"
        name="phone"
        type="tel"
        autoComplete="tel"
        placeholder={form.country === 'XK' ? '+383 44 123 456' : '+389 70 123 456'}
        hint="Klientët të thërrasin këtu nëse duan ta anulojnë një porosi."
        value={form.phone}
        error={errors.phone}
        onChange={(e) => change('phone', e.target.value)}
      />
      <button className="btn" disabled={busy}>
        {busy ? 'Duke e hapur…' : 'Hap dyqanin'}
      </button>
    </form>
  )
}
