// Sign in (/kycu) and sign up (/regjistrohu): the same form, sign-up also asks for a name.
import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { post } from '../api.js'
import { homeOf, safeNext, useAuth } from '../auth.jsx'
import { Field, Loading, Notice, Page } from '../ui.jsx'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function SignIn({ isNew = false }) {
  const { user, refresh } = useAuth()
  const [params] = useSearchParams()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  const next = safeNext(params.get('next'))
  const query = next ? `?next=${encodeURIComponent(next)}` : ''

  if (user) return <Navigate to={next ?? homeOf(user)} replace />
  if (user === undefined && !busy) {
    return (
      <Page>
        <Loading />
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
    setBusy(true)
    try {
      await post(isNew ? '/auth/sign-up/email' : '/auth/sign-in/email', form)
      if (!(await refresh())) setProblem('U kyçe, por faqja s’u hap. Rifreskoje.')
    } catch (err) {
      setErrors(err.fields)
      setProblem(err.message)
    } finally {
      setBusy(false)
    }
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
    <Page title={isNew ? 'Hap llogari' : 'Kyçu'}>
      <form className="card narrow" onSubmit={submit} noValidate>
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
    </Page>
  )
}
