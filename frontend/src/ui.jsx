// Small pieces every screen of the flow uses.
import { useState } from 'react'
import { Link, NavLink } from 'react-router'
import { homeOf, useAuth } from './auth.jsx'
import { dateTime, money } from './format.js'
import { Logo } from './Logo.jsx'

const ROLE_NAMES = { customer: 'Klient', owner: 'Pronar', staff: 'Staf', admin: 'Admin' }

/** Header + content. The menu shows only what this role can open. */
export function Page({ title, children }) {
  const { user, signOut } = useAuth()
  const [failed, setFailed] = useState(false)
  return (
    <>
      <div className="awning" aria-hidden="true" />
      <div className="page flow">
        <header className="flow-top">
          <Link to="/" className="flow-logo">
            <Logo size={40} />
          </Link>
          {user && (
            <nav className="flow-nav" aria-label="Menyja">
              {user.role !== 'admin' && (
                <NavLink to={homeOf(user)}>{user.role === 'customer' ? 'Porositë e mia' : 'Porositë e dyqanit'}</NavLink>
              )}
              <span className="flow-user">
                {user.name} <span className="pill">{ROLE_NAMES[user.role]}</span>
              </span>
              <button type="button" className="link-btn" onClick={() => signOut().catch(() => setFailed(true))}>
                Dil
              </button>
            </nav>
          )}
          {user === null && (
            <nav className="flow-nav" aria-label="Menyja">
              <NavLink to="/kycu">Kyçu</NavLink>
              <NavLink to="/regjistrohu">Regjistrohu</NavLink>
            </nav>
          )}
        </header>
        {failed && <Notice>Dalja nuk u krye. Provo prapë.</Notice>}
        <main>
          {title && <h1>{title}</h1>}
          {children}
        </main>
      </div>
    </>
  )
}

export function Loading({ text = 'Duke u hapur…' }) {
  return (
    <p className="loading" role="status">
      <span className="spinner" aria-hidden="true" />
      {text}
    </p>
  )
}

/** A message with a terracotta edge: something went wrong or needs attention. */
export function Notice({ children, kind = 'bad' }) {
  return (
    <div className={`notice ${kind}`} role={kind === 'bad' ? 'alert' : 'status'}>
      {children}
    </div>
  )
}

export function ErrorBox({ error, onRetry }) {
  return (
    <Notice>
      <p>{error.message}</p>
      {onRetry && error.status !== 404 && error.status !== 403 && (
        <button type="button" className="btn small" onClick={onRetry}>
          Provo prapë
        </button>
      )}
    </Notice>
  )
}

export function Empty({ title, children }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      {children}
    </div>
  )
}

/** Label + input + its error. `as` can be 'input', 'textarea' or 'select'. */
export function Field({ label, name, error, hint, as: Tag = 'input', children, ...rest }) {
  const id = `f-${name}`
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Tag
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-help` : undefined}
        {...rest}
      >
        {children}
      </Tag>
      {error ? (
        <p className="field-error" id={`${id}-help`}>
          {error}
        </p>
      ) : (
        hint && (
          <p className="field-hint" id={`${id}-help`}>
            {hint}
          </p>
        )
      )}
    </div>
  )
}

const STATUS = {
  new: 'E re',
  confirmed: 'E konfirmuar',
  shipped: 'E nisur',
  completed: 'E përfunduar',
  cancelled: 'E anuluar',
  returned: 'E kthyer',
}

export const Status = ({ value }) => <span className={`status status-${value}`}>{STATUS[value]}</span>

/** Subtotal, coupon, delivery and the total to pay at the door. Works for a quote and for a saved order. */
export function Totals({ of, currency }) {
  return (
    <dl className="totals">
      <div>
        <dt>Produktet</dt>
        <dd>{money(of.subtotal, currency)}</dd>
      </div>
      {of.discount > 0 && (
        <div>
          <dt>Zbritja{typeof of.coupon === 'string' && ` (${of.coupon})`}</dt>
          <dd>−{money(of.discount, currency)}</dd>
        </div>
      )}
      <div>
        <dt>Dërgesa{of.city && ` (${of.city})`}</dt>
        <dd>
          {of.delivery_price === null
            ? 'sipas qytetit'
            : of.delivery_price === 0
              ? 'falas'
              : money(of.delivery_price, currency)}
        </dd>
      </div>
      {of.total !== null && (
        <div className="grand">
          <dt>Paguan te dera</dt>
          <dd>{money(of.total, currency)}</dd>
        </div>
      )}
    </dl>
  )
}

export function OrderLines({ lines, currency }) {
  return (
    <ul className="lines">
      {lines.map((l, i) => (
        <li key={i}>
          <span>
            {l.quantity} × {l.product_name}
            {l.variant_label && <small> · {l.variant_label}</small>}
          </span>
          <span>{money(l.line_total, currency)}</span>
        </li>
      ))}
    </ul>
  )
}

/** Who gets the order, where, and when it was placed and confirmed. */
export function DeliveryDetails({ order: o }) {
  return (
    <>
      <p>
        {o.first_name} {o.last_name}
        <br />
        <a href={`tel:${o.phone}`}>{o.phone}</a>
        <br />
        {o.address}, {o.city}
      </p>
      {o.note && <p>Shënim: {o.note}</p>}
      <p className="field-hint">
        Porositur: {dateTime(o.created_at)}
        {o.confirmed_at && (
          <>
            <br />
            Konfirmuar: {dateTime(o.confirmed_at)}
          </>
        )}
      </p>
    </>
  )
}
