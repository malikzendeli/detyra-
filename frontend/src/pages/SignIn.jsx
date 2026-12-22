// Sign in (/kycu) and sign up (/regjistrohu): the same form, sign-up also asks for a name.
import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { post } from '../api.js'
import { homeOf, safeNext, useAuth } from '../auth.jsx'
import { Field, Notice, Page, Skeleton } from '../ui.jsx'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Development only: the test accounts that `npm run migrate` adds (backend/src/seed.js). One click each.
const TEST_PASSWORD = 'tezga-prova-1'
const TEST_ACCOUNTS = [
  { role: 'Klient', email: 'klienti@tezga.test', does: 'Blen në Butiku Era' },
  { role: 'Klient 2', email: 'klienti2@tezga.test', does: 'Ka tashmë një porosi' },
  { role: 'Pronar', email: 'pronari@tezga.test', does: 'Konfirmon porositë e Butiku Era' },
  { role: 'Staf', email: 'stafi@tezga.test', does: 'Punon në Butiku Era' },
  { role: 'Pronar 2', email: 'pronari2@tezga.test', does: 'Ka Teknika Lumi dhe Lumi Sport' },
  { role: 'Admin', email: 'admin@tezga.test', does: 'Hap faqen /ai-test' },
]

export default function SignIn({ isNew = false }) {
  const { user, refresh } = useAuth()
  const [params] = useSearchParams()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [quick, setQuick] = useState(false)

  const next = safeNext(params.get('next'))
  const query = next ? `?next=${encodeURIComponent(next)}` : ''

  if (user) {
    // A test owner or admin clicked from a shop link: the shop is for customers, so go to their own start page.
    const to = next && !(quick && user.role !== 'customer') ? next : homeOf(user)
    return <Navigate to={to} replace />
  }
  if (user === undefined && !busy) {
    return (
      <Page>
        <Skeleton kind="form" rows={2} />
      </Page>
    )
  }

  function check() {
    const found = {}
    if (isNew && form.name.trim().length < 2) found.name = 'Shkruaj emrin tënd.'
    if (!EMAIL.test(form.email.trim())) found.email = 'Shkruaj një email të vlefshëm, p.sh. arta@gmail.com.'
    if (!form.password) found.password = 'Shkruaj fjalëkalimin.'
    else if (isNew && form.password.length < 8) found.password = 'Fjalëkalimi duhet të ketë të paktën 8 shenja.'
    return found
  }

  async function submit(e) {
    e.preventDefault()
    const found = check()
    setErrors(found)
    setProblem('')
    if (Object.keys(found).length) return
    await send(isNew ? '/auth/sign-up/email' : '/auth/sign-in/email', form)
  }

  async function send(path, body) {
    setBusy(true)
    try {
      await post(path, body)
      if (!(await refresh())) setProblem('U kyçe, por faqja s’u hap. Rifreskoje.')
    } catch (err) {
      setErrors(err.fields)
      setProblem(err.message)
    } finally {
      setBusy(false)
    }
  }

  function signInAs(email) {
    setQuick(true)
    setErrors({})
    setProblem('')
    send('/auth/sign-in/email', { email, password: TEST_PASSWORD })
  }

  const field = (name) => ({
    name,
    value: form[name],
    error: errors[name],
    onChange: (e) => {
      setForm({ ...form, [name]: e.target.value })
      setErrors({ ...errors, [name]: undefined }) // the message goes away when you start fixing the field
    },
  })

  return (
    <Page
      title={isNew ? 'Hap llogari' : 'Mirë se u ktheve'}
      sub={isNew ? 'Të duhet vetëm një email dhe një fjalëkalim.' : 'Kyçu me email-in dhe fjalëkalimin tënd.'}
    >
      <div className="signin">
        <form className="card appear" onSubmit={submit} noValidate>
          {next && !problem && <Notice kind="info">Kyçu ose regjistrohu, pastaj kthehesh aty ku ishe.</Notice>}
          {problem && <Notice>{problem}</Notice>}
          {isNew && <Field label="Emri dhe mbiemri" autoComplete="name" maxLength={80} {...field('name')} />}
          <Field label="Email" type="email" autoComplete="email" {...field('email')} />
          <Field
            label="Fjalëkalimi"
            type="password"
            autoComplete={isNew ? 'new-password' : 'current-password'}
            hint={isNew ? 'Të paktën 8 shenja.' : undefined}
            maxLength={128}
            {...field('password')}
          />
          <button className="btn" disabled={busy}>
            {busy ? 'Prit pak…' : isNew ? 'Regjistrohu' : 'Kyçu'}
          </button>
          <p className="after-form">
            {isNew ? 'Ke llogari?' : 'S’ke llogari?'}{' '}
            <Link to={(isNew ? '/kycu' : '/regjistrohu') + query}>{isNew ? 'Kyçu' : 'Regjistrohu'}</Link>
          </p>
        </form>

        {!isNew && import.meta.env.DEV && (
          <section className="card test-logins" aria-labelledby="test-logins">
            <h2 id="test-logins">Llogaritë e provës</h2>
            <p className="field-hint">
              Shtyp një rol dhe kyçesh direkt. Fjalëkalimi i të gjithave: <strong>{TEST_PASSWORD}</strong>
            </p>
            <ul>
              {TEST_ACCOUNTS.map((a) => (
                <li key={a.email}>
                  <button type="button" disabled={busy} onClick={() => signInAs(a.email)}>
                    <span className="pill">{a.role}</span>
                    <span>
                      {a.does}
                      <small>{a.email}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="field-hint">Shihet vetëm kur e nis projektin me npm run dev.</p>
          </section>
        )}
      </div>
    </Page>
  )
}
