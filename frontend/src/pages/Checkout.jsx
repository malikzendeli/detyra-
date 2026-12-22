// Steps 4 and 5: where to deliver, the exact total to pay at the door, and "Porosit".
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { post } from '../api.js'
import { useAuth } from '../auth.jsx'
import { money } from '../format.js'
import { useCart, useLoad, useQuote } from '../hooks.js'
import { Icon } from '../icons.jsx'
import { CartLink, Empty, ErrorBox, Field, Notice, OrderLines, Page, Skeleton, Steps, Totals } from '../ui.jsx'

const OTHER = '__other'

export default function Checkout() {
  const { slug } = useParams()
  return <CheckoutOf key={slug} slug={slug} />
}

// The same checks as in the back end, only earlier. The back end decides.
function check(form, city) {
  const found = {}
  if (form.first_name.trim().length < 2) found.first_name = 'Shkruaj emrin.'
  if (form.last_name.trim().length < 2) found.last_name = 'Shkruaj mbiemrin.'
  const phone = form.phone.replace(/[\s\-/.()]/g, '').replace(/^00/, '+')
  if (!/^\+38[39][1-9]\d{7}$/.test(phone)) {
    found.phone = 'Shkruaj një numër nga Kosova (+383) ose Maqedonia e Veriut (+389), p.sh. +383 44 123 456.'
  }
  if (city.length < 2) found.city = 'Zgjidh ose shkruaj qytetin.'
  if (form.address.trim().length < 5) found.address = 'Shkruaj adresën: rruga dhe numri.'
  return found
}

function CheckoutOf({ slug }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data, error, reload } = useLoad(`/shops/${encodeURIComponent(slug)}`)
  const { cart, forget } = useCart(user.id, slug)
  const [form, setForm] = useState(() => {
    const [first, ...rest] = user.name.split(' ')
    return { first_name: first, last_name: rest.join(' '), phone: '', listed: '', other: '', address: '', note: '' }
  })
  const [errors, setErrors] = useState({})
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  const city = (form.listed === OTHER ? form.other : form.listed).trim()
  const { quote, error: quoteError, reload: requote } = useQuote(slug, { ...cart, city })
  const count = cart.items.reduce((sum, i) => sum + i.quantity, 0)
  const top = <CartLink slug={slug} count={count} />
  const back = { to: `/d/${slug}/shporta`, label: 'Te shporta' }
  const title = 'Ku ta sjellim?'

  if (error) {
    return (
      <Page title={title} top={top} back={back}>
        <ErrorBox error={error} onRetry={reload} />
      </Page>
    )
  }
  if (!data) {
    return (
      <Page title={title} top={top} back={back}>
        <Skeleton kind="order" />
      </Page>
    )
  }
  if (cart.items.length === 0) {
    return (
      <Page title={title} top={top} back={back}>
        <Empty title="Shporta është bosh.">
          <Link className="btn small" to={`/d/${slug}`}>
            Shiko produktet
          </Link>
        </Empty>
      </Page>
    )
  }

  const { currency, other_cities_delivery_price: otherPrice } = data.shop
  const total = quote?.total ?? null

  async function submit(e) {
    e.preventDefault()
    const found = check(form, city)
    setErrors(found)
    setProblem('')
    if (Object.keys(found).length || total === null) return
    setBusy(true)
    try {
      const { order } = await post(`/shops/${slug}/orders`, {
        items: cart.items,
        coupon: cart.coupon,
        first_name: form.first_name,
        last_name: form.last_name,
        phone: form.phone,
        city,
        address: form.address,
        note: form.note,
        expected_total: total, // the total on the screen (rule 1)
      })
      forget()
      navigate(`/porosite/${order.id}`, { replace: true, state: { placed: true } })
    } catch (err) {
      setErrors(err.fields)
      setProblem(err.message)
      setBusy(false)
      if (err.status === 409) requote() // show the new price, or what is missing
    }
  }

  const field = (name) => ({
    name,
    value: form[name],
    error: errors[name],
    onChange: (e) => {
      setForm({ ...form, [name]: e.target.value })
      // The message goes away when you start fixing the field. Both city fields share one message.
      setErrors({ ...errors, [name === 'listed' || name === 'other' ? 'city' : name]: undefined })
    },
  })

  return (
    <Page title={title} top={top} back={back}>
      <Steps at={2} />
      <form className="split" onSubmit={submit} noValidate>
        <section className="card" aria-label="Ku ta sjellim">
          <div className="two">
            <Field label="Emri" autoComplete="given-name" maxLength={60} {...field('first_name')} />
            <Field label="Mbiemri" autoComplete="family-name" maxLength={60} {...field('last_name')} />
          </div>
          <Field
            label="Telefoni"
            type="tel"
            autoComplete="tel"
            placeholder="+383 44 123 456"
            hint="Dyqani të thërret për ta konfirmuar porosinë."
            {...field('phone')}
          />
          <Field as="select" label="Qyteti" {...field('listed')} error={form.listed === OTHER ? undefined : errors.city}>
            <option value="">Zgjidh qytetin</option>
            {data.cities.map((c) => (
              <option key={c.city} value={c.city}>
                {c.city} · dërgesa {money(c.price, currency)}
              </option>
            ))}
            <option value={OTHER}>Qytet tjetër · dërgesa {money(otherPrice, currency)}</option>
          </Field>
          {form.listed === OTHER && <Field label="Cili qytet?" maxLength={60} {...field('other')} error={errors.city} />}
          <Field label="Adresa" autoComplete="street-address" placeholder="Rruga dhe numri" maxLength={200} {...field('address')} />
          <Field as="textarea" label="Shënim për dyqanin (nëse do)" rows={2} maxLength={500} {...field('note')} />
        </section>

        <section className="card sticky-side summary" aria-label="Porosia">
          <h2>Porosia</h2>
          {problem && <Notice>{problem}</Notice>}
          {quoteError ? (
            <>
              {quoteError.message !== problem && (
                <ErrorBox error={quoteError} onRetry={quoteError.status === 409 ? undefined : requote} />
              )}
              <Link className="btn small plain" to={`/d/${slug}/shporta`}>
                Ndryshoje shportën
              </Link>
            </>
          ) : (
            <>
              {quote ? (
                <>
                  <OrderLines lines={quote.lines} currency={currency} />
                  <Totals of={quote} currency={currency} />
                </>
              ) : (
                <Skeleton kind="totals" />
              )}
              <button className="btn wide" disabled={busy || !quote}>
                {busy ? 'Duke porositur…' : total === null ? 'Porosit' : `Porosit · ${money(total, currency)}`}
              </button>
              <p className="pay-note">
                <Icon name="cash" />
                {total === null
                  ? 'Zgjidh qytetin për ta parë totalin.'
                  : `Te dera paguan saktësisht ${money(total, currency)}, me para në dorë.`}
              </p>
            </>
          )}
        </section>
      </form>
    </Page>
  )
}
