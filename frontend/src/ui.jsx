// Small pieces every screen uses: the shell, messages, fields, the domes of an order, skeletons.
import { useState } from 'react'
import { Link, NavLink, useLocation, useParams } from 'react-router'
import { post } from './api.js'
import { useAuth } from './auth.jsx'
import { dateTime, money } from './format.js'
import { Icon } from './icons.jsx'
import { Logo } from './Logo.jsx'

// ---------- The shell ----------

/**
 * The ink bar on top (and, for sellers on a phone, the tab bar at the bottom), then the page.
 * `top` adds something to the bar (the cart in a shop). `back` is { to, label }. `actions` sit next to the title.
 */
export function Page({ title, sub, back, actions, top, children }) {
  const { user } = useAuth()
  const seller = user && (user.role === 'owner' || user.role === 'staff')
  return (
    <div className={seller ? 'has-tabbar' : undefined}>
      <Shell user={user} top={top} />
      <main className="page-main">
        {back && (
          <Link className="back" to={back.to}>
            <Icon name="left" />
            {back.label}
          </Link>
        )}
        {(title || actions) && (
          <div className="page-head">
            {title && <h1>{title}</h1>}
            {actions}
            {sub && <p className="sub">{sub}</p>}
          </div>
        )}
        {children}
      </main>
    </div>
  )
}

export function Shell({ user, top, plain = false }) {
  const { signOut } = useAuth()
  const [failed, setFailed] = useState(false)
  const out = () => signOut().catch(() => setFailed(true))
  return (
    <header className="shell-top">
      <div className="shell-top-in">
        <Link to="/" className="brand" aria-label="Tezga, faqja e parë">
          <Logo size={34} />
        </Link>
        {!plain && user && (user.role === 'owner' || user.role === 'staff') && <SellerNav user={user} />}
        <nav className="shell-links" aria-label="Llogaria">
          {top}
          {user?.role === 'customer' && (
            <NavLink className="shell-link" to="/porosite" end aria-label="Porositë e mia">
              <Icon name="orders" />
              <span className="long">Porositë e mia</span>
            </NavLink>
          )}
          {user && (
            <>
              <span className="shell-who">{user.name}</span>
              <button type="button" className="link-btn" onClick={out} aria-label="Dil">
                <Icon name="out" />
                <span className="long">Dil</span>
              </button>
            </>
          )}
          {user === null && (
            <>
              <NavLink className="shell-link" to="/kycu">
                Kyçu
              </NavLink>
              <NavLink className="shell-link" to="/regjistrohu">
                Regjistrohu
              </NavLink>
            </>
          )}
        </nav>
      </div>
      {failed && (
        <p className="shell-error" role="alert">
          Dalja nuk u krye. Provo prapë.
        </p>
      )}
    </header>
  )
}

/** Orders, products, the shop, share. Staff see orders and products only. */
function SellerNav({ user }) {
  const params = useParams()
  const { pathname } = useLocation()
  const shop = user.shops.find((s) => s.slug === params.slug) ?? user.shops[0]
  if (!shop) return null
  const owner = shop.role === 'owner'
  return (
    <nav className="seller-nav" aria-label={`Dyqani ${shop.name}`}>
      {/* One order is still part of the orders tab */}
      <NavLink to="/paneli" end className={({ isActive }) => (isActive || pathname.startsWith('/paneli/porosite') ? 'active' : undefined)}>
        <Icon name="orders" />
        Porositë
      </NavLink>
      <NavLink to={`/paneli/${shop.slug}/produktet`}>
        <Icon name="products" />
        Produktet
      </NavLink>
      {owner && (
        <NavLink to={`/paneli/${shop.slug}/nisja`}>
          <Icon name="shop" />
          {shop.status === 'draft' ? 'Hapat' : 'Dyqani'}
        </NavLink>
      )}
      {owner && shop.status !== 'draft' && (
        <NavLink to={`/paneli/${shop.slug}/ndaj`}>
          <Icon name="share" />
          Ndaje
        </NavLink>
      )}
    </nav>
  )
}

/** The cart in the top bar, with how many pieces are in it. */
export function CartLink({ slug, count }) {
  return (
    <Link className="shell-link cart-link" to={`/d/${slug}/shporta`} aria-label={`Shporta, ${count} copë`}>
      <Icon name="bag" />
      <span className="long">Shporta</span>
      {count > 0 && <span className="count-dot">{count}</span>}
    </Link>
  )
}

// ---------- Domes: the steps of an order, and of any task ----------

/** One dome. state: 'done' | 'now' | undefined (still to come). */
export function Dome({ state }) {
  return (
    <svg className={state ? `dome ${state}` : 'dome'} viewBox="0 0 16 14" aria-hidden="true" focusable="false">
      <path d="M1.75 13.25V8a6.25 6.25 0 0 1 12.5 0v5.25z" />
    </svg>
  )
}

const ROAD = ['new', 'confirmed', 'shipped', 'completed']

/** The four steps of an order: new, confirmed, shipped, completed. The status word next to it says the same. */
export function Domes({ status, big = false }) {
  const stopped = status === 'cancelled'
  // Returned: it got as far as shipped.
  const at = status === 'returned' ? 3 : status === 'completed' ? 4 : ROAD.indexOf(status)
  return (
    <span className={`domes${big ? ' big' : ''}${stopped ? ' stopped' : ''}`} aria-hidden="true">
      {ROAD.map((step, i) => (
        <Dome key={step} state={stopped ? undefined : i < at ? 'done' : i === at ? 'now' : undefined} />
      ))}
    </span>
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

export const Status = ({ value }) => (
  <span className={`status status-${value}`}>
    <Dome />
    {STATUS[value]}
  </span>
)

const STEPS = ['Shporta', 'Adresa', 'Gati']

/** Where you are in a task: domes on a line. `done` overrides which are done; with onPick each step is a button. */
export function Steps({ at, names = STEPS, done, label = 'Hapat e porosisë', onPick }) {
  return (
    <ol className="steps" aria-label={label}>
      {names.map((name, i) => {
        const isDone = done ? done[i] : i + 1 < at
        const isNow = i + 1 === at
        const inner = (
          <>
            <span className="step-top">
              <Dome state={isNow ? 'now' : isDone ? 'done' : undefined} />
              <i className="step-line" />
            </span>
            <span className="step-label">
              {name}
              {isDone && <span className="visually-hidden"> (bërë)</span>}
            </span>
          </>
        )
        return (
          <li key={name} className={isDone ? 'done' : undefined} aria-current={isNow ? 'step' : undefined}>
            {onPick ? (
              <button type="button" className="step" onClick={() => onPick(i + 1)}>
                {inner}
              </button>
            ) : (
              <span className="step">{inner}</span>
            )}
          </li>
        )
      })}
    </ol>
  )
}

// ---------- Messages ----------

/** A message in a tinted box: bad (default), ok or info. */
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
        <button type="button" className="btn small plain" onClick={onRetry}>
          <Icon name="refresh" />
          Provo prapë
        </button>
      )}
    </Notice>
  )
}

/** Nothing here yet: a big outlined dome, a sentence, and the way on. */
export function Empty({ title, children }) {
  return (
    <div className="empty">
      <Dome />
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

// ---------- Orders ----------

/** One order in a list: its domes, number, who or which shop, the total and the status word. */
export function OrderRow({ to, order: o, title, meta, highlight = false }) {
  return (
    <li>
      <Link className={highlight ? 'order-row card now' : 'order-row card'} to={to}>
        <span className="order-main">
          <Domes status={o.status} />
          <span className="order-title">
            <b>{o.number}</b> {title}
          </span>
          <small>{meta}</small>
        </span>
        <span className="order-side">
          <b className="order-total money">{money(o.total, o.currency)}</b>
          <Status value={o.status} />
        </span>
      </Link>
    </li>
  )
}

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
            <b className="qty">{l.quantity} ×</b> {l.product_name}
            {l.variant_label && <small> · {l.variant_label}</small>}
          </span>
          <span className="money">{money(l.line_total, currency)}</span>
        </li>
      ))}
    </ul>
  )
}

/** Who gets the order and where. */
export function DeliveryDetails({ order: o }) {
  return (
    <dl className="facts">
      <div>
        <dt>Marrësi</dt>
        <dd>
          {o.first_name} {o.last_name}
        </dd>
      </div>
      <div>
        <dt>Telefoni</dt>
        <dd>
          <a href={`tel:${o.phone}`}>{o.phone}</a>
        </dd>
      </div>
      <div>
        <dt>Adresa</dt>
        <dd>
          {o.address}, {o.city}
        </dd>
      </div>
      {o.note && (
        <div>
          <dt>Shënim</dt>
          <dd>{o.note}</dd>
        </div>
      )}
    </dl>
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
      {MOMENTS.filter(([key]) => o[key]).map(([key, label]) => {
        const stop = key === 'cancelled_at' || key === 'returned_at'
        return (
          <li key={key} className={stop ? 'stop' : undefined}>
            <Dome state={stop ? undefined : 'done'} />
            <span>
              <strong>{label}</strong> <time dateTime={o[key]}>{dateTime(o[key])}</time>
              {key === 'shipped_at' && o.courier_name && (
                <small>
                  {o.courier_name}
                  {o.tracking_code && ` · kodi ${o.tracking_code}`}
                </small>
              )}
              {key === 'cancelled_at' && o.cancel_reason && <small>{o.cancel_reason}</small>}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

// ---------- Loading skeletons: grey shapes of what is coming, not an empty page ----------

const Bar = ({ w = '100%', h = 14, dome = false }) => (
  <span className={dome ? 'sk dome-sk' : 'sk'} style={{ width: w, height: h }} />
)

const SkDomes = ({ size = 14 }) => (
  <span className="sk-domes">
    {[0, 1, 2, 3].map((i) => (
      <Bar key={i} w={`${size}px`} h={Math.round(size * 0.86)} dome />
    ))}
  </span>
)

/** kind: 'list' (orders), 'shop' (product cells), 'order' (one order), 'form' (a slab with fields), 'totals' (sums). */
export function Skeleton({ kind = 'list', rows = 4 }) {
  let body
  if (kind === 'shop') {
    body = (
      <>
        <div className="sk-shop-head">
          <Bar w="64px" h={64} />
          <span>
            <Bar w="70%" h={32} />
            <Bar w="50%" />
          </span>
        </div>
        <div className="goods">
          {Array.from({ length: rows }, (_, i) => (
            <div className="good sk-cell" key={i}>
              <span className="sk sk-photo" />
              <Bar w="70%" h={16} />
              <Bar w="35%" h={20} />
              <Bar h={40} />
            </div>
          ))}
        </div>
      </>
    )
  } else if (kind === 'order') {
    body = (
      <div className="split">
        <div className="card sk-card">
          <SkDomes size={26} />
          <Bar w="70%" h={26} />
          <Bar />
          <Bar w="60%" />
          <Bar w="40%" h={48} />
        </div>
        <div className="card sk-card">
          <Bar w="40%" h={20} />
          <Bar />
          <Bar w="80%" />
          <Bar w="50%" h={28} />
        </div>
      </div>
    )
  } else if (kind === 'totals') {
    // Only the sums are being worked out: three short rows, the size of the totals.
    body = (
      <div className="sk-totals">
        <Bar />
        <Bar />
        <Bar w="60%" h={28} />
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
            <span className="sk-row-main">
              <SkDomes />
              <Bar w="55%" h={18} />
              <Bar w="40%" />
            </span>
            <Bar w="64px" h={26} />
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
    {!title && (
      <div className="page-head" aria-hidden="true">
        <Bar w="min(60%, 360px)" h={38} />
      </div>
    )}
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
