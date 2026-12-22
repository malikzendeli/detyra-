// Small pieces every screen of the flow uses.
import { useState } from 'react'
import { Link, NavLink } from 'react-router'
import { post } from './api.js'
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
                <NavLink to={homeOf(user)}>
                  {user.role === 'customer' ? (
                    'Porositë e mia'
                  ) : (
                    <>
                      Porositë<span className="long"> e dyqanit</span>
                    </>
                  )}
                </NavLink>
              )}
              <span className="flow-user">
                <span className="long">{user.name}</span> <span className="pill">{ROLE_NAMES[user.role]}</span>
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

const STEPS = ['Shporta', 'Adresa', 'Gati']

/** Where the customer is while ordering: 1 cart, 2 address, 3 done. */
export function Steps({ at, names = STEPS, label = 'Hapat e porosisë' }) {
  return (
    <ol className="steps" aria-label={label}>
      {names.map((name, i) => (
        <li key={name} className={i + 1 < at ? 'done' : undefined} aria-current={i + 1 === at ? 'step' : undefined}>
          <span className="step-no" aria-hidden="true">
            {i + 1 < at ? '✓' : i + 1}
          </span>
          {name}
        </li>
      ))}
    </ol>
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
      <Timeline order={o} />
    </>
  )
}

const MOMENTS = [
  ['created_at', 'Porositur'],
  ['confirmed_at', 'Konfirmuar'],
  ['shipped_at', 'Nisur'],
  ['completed_at', 'Përfunduar'],
  ['returned_at', 'Kthyer'],
  ['cancelled_at', 'Anuluar'],
]

/** When each step happened, and the courier or the reason when there is one. */
export function Timeline({ order: o }) {
  return (
    <ol className="timeline">
      {MOMENTS.filter(([key]) => o[key]).map(([key, label]) => (
        <li key={key} className={key === 'cancelled_at' || key === 'returned_at' ? 'stop' : undefined}>
          <span>{label}</span> <time dateTime={o[key]}>{dateTime(o[key])}</time>
          {key === 'shipped_at' && o.courier_name && (
            <small>
              {o.courier_name}
              {o.tracking_code && ` · kodi ${o.tracking_code}`}
            </small>
          )}
          {key === 'cancelled_at' && o.cancel_reason && <small>{o.cancel_reason}</small>}
        </li>
      ))}
    </ol>
  )
}

// ---------- Loading skeletons: grey shapes of what is coming, not an empty page ----------

const Bar = ({ w = '100%', h = 14 }) => <span className="sk" style={{ width: w, height: h }} />

/** kind: 'list' (orders), 'shop' (product cards), 'order' (one order), 'form' (a card with fields), 'totals' (sums). */
export function Skeleton({ kind = 'list', rows = 4 }) {
  let body
  if (kind === 'shop') {
    body = (
      <>
        <div className="sk-chips">
          <Bar w="90px" h={32} />
          <Bar w="80px" h={32} />
          <Bar w="110px" h={32} />
        </div>
        <div className="goods">
          {Array.from({ length: rows }, (_, i) => (
            <div className="card sk-card" key={i}>
              <Bar h={110} />
              <Bar w="60%" h={20} />
              <Bar w="90%" />
              <Bar w="35%" h={22} />
              <Bar h={44} />
            </div>
          ))}
        </div>
      </>
    )
  } else if (kind === 'order') {
    body = (
      <div className="split">
        <div className="card sk-card">
          <Bar w="30%" h={22} />
          <Bar />
          <Bar />
          <Bar w="70%" />
          <Bar w="50%" h={26} />
        </div>
        <div className="card sk-card">
          <Bar w="40%" h={20} />
          <Bar w="70%" />
          <Bar w="55%" />
          <Bar h={48} />
        </div>
      </div>
    )
  } else if (kind === 'totals') {
    // Only the sums are being worked out: three short rows, the size of the totals.
    body = (
      <div className="sk-totals">
        <Bar />
        <Bar />
        <Bar w="60%" h={24} />
      </div>
    )
  } else if (kind === 'form') {
    body = (
      <div className="card sk-card narrow-wide">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="sk-field">
            <Bar w="30%" />
            <Bar h={48} />
          </div>
        ))}
        <Bar w="40%" h={48} />
      </div>
    )
  } else {
    body = (
      <ul className="order-list">
        {Array.from({ length: rows }, (_, i) => (
          <li key={i} className="card sk-row">
            <span>
              <Bar w="55%" h={18} />
              <Bar w="35%" />
            </span>
            <Bar w="70px" h={24} />
          </li>
        ))}
      </ul>
    )
  }
  return (
    <div className="skeleton" role="status" aria-live="polite">
      <span className="visually-hidden">Duke u hapur…</span>
      <div aria-hidden="true">{body}</div>
    </div>
  )
}

/** A whole page while its code or its data loads. */
export const PageSkeleton = ({ kind, title }) => (
  <Page title={title}>
    {!title && <Bar w="45%" h={34} />}
    <Skeleton kind={kind} />
  </Page>
)

// ---------- Sellers ----------

/** "Confirm your email" with a button to send it again. Shown to sellers until they do it. */
export function VerifyEmail() {
  const { user } = useAuth()
  const [state, setState] = useState({})
  if (!user || user.email_verified) return null
  async function resend() {
    setState({ busy: true })
    try {
      await post('/me/verify-email', {})
      setState({ sent: true })
    } catch (err) {
      setState({ error: err.message })
    }
  }
  return (
    <Notice kind="info">
      <p>
        <strong>Konfirmo email-in.</strong> Të dërguam një lidhje te {user.email}. Pa të, dyqani s’mund të publikohet.
      </p>
      {state.sent && <p>U dërgua prapë. Shiko edhe te Spam.</p>}
      {state.error && <p>{state.error}</p>}
      {!state.sent && (
        <button type="button" className="btn small plain" disabled={state.busy} onClick={resend}>
          {state.busy ? 'Duke dërguar…' : 'Dërgoje prapë'}
        </button>
      )}
    </Notice>
  )
}

/** The pages of one shop in the panel. Staff see only orders and products. */
export function ShopTabs({ slug }) {
  const { user } = useAuth()
  const shop = user.shops.find((s) => s.slug === slug)
  const owner = shop?.role === 'owner'
  return (
    <nav className="tabs" aria-label={`Dyqani ${shop?.name ?? slug}`}>
      <NavLink to="/paneli" end>
        Porositë
      </NavLink>
      <NavLink to={`/paneli/${slug}/produktet`}>Produktet</NavLink>
      {owner && <NavLink to={`/paneli/${slug}/nisja`}>{shop.status === 'draft' ? 'Hapat' : 'Rregullimet'}</NavLink>}
      {owner && shop.status !== 'draft' && <NavLink to={`/paneli/${slug}/ndaj`}>Ndaje</NavLink>}
    </nav>
  )
}
