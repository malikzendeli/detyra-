// Flow 2, step 3: the orders of the shops where this owner or staff member works, filtered by status.
// The first thing on the screen is how many new orders wait. Products, settings and sharing are in the tab bar.
import { Link, useSearchParams } from 'react-router'
import { useAuth } from '../auth.jsx'
import { dateTime, money } from '../format.js'
import { useLoad } from '../hooks.js'
import { Icon } from '../icons.jsx'
import { Empty, ErrorBox, Notice, OrderRow, Page, Skeleton } from '../ui.jsx'

const FILTERS = [
  [null, 'Të gjitha'],
  ['new', 'Të reja'],
  ['confirmed', 'Të konfirmuara'],
  ['shipped', 'Të nisura'],
  ['completed', 'Të përfunduara'],
  ['cancelled', 'Të anuluara'],
  ['returned', 'Të kthyera'],
]

function Headline({ fresh }) {
  if (fresh === undefined) return 'Porositë'
  if (fresh === 0) return 'S’ke porosi të reja'
  return (
    <>
      Ke <span className="hot">{fresh}</span> {fresh === 1 ? 'porosi të re' : 'porosi të reja'}
    </>
  )
}

export default function Panel() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const status = params.get('statusi')
  const { data, error, reload } = useLoad(`/shop/orders${status ? `?status=${encodeURIComponent(status)}` : ''}`)
  const counts = data?.summary.counts
  const fresh = counts ? (counts.new ?? 0) : undefined
  const drafts = user.shops.filter((s) => s.status === 'draft' && s.role === 'owner')
  const sales = data?.summary.sales_this_month ?? []

  const sub = (
    <>
      {fresh > 0 ? (fresh === 1 ? 'Thirre klientin sot. ' : 'Thirri klientët sot. ') : ''}
      {sales.length > 0 && (
        <>
          Këtë muaj:{' '}
          {sales.map((s, i) => (
            <span key={s.currency}>
              {i > 0 && ' · '}
              <strong className="money">{money(s.total, s.currency)}</strong> nga {s.orders} porosi
            </span>
          ))}
        </>
      )}
    </>
  )

  return (
    <Page
      title={<Headline fresh={fresh} />}
      sub={sub}
      actions={
        <button type="button" className="icon-btn" onClick={reload} aria-label="Rifresko porositë" title="Rifresko">
          <Icon name="refresh" />
        </button>
      }
    >
      {drafts.map((s) => (
        <Notice kind="info" key={s.slug}>
          <p>
            <strong>{s.name} ende s’është publikuar.</strong> Klientët s’e shohin derisa ta publikosh.
          </p>
          <Link className="btn small" to={`/paneli/${s.slug}/nisja`}>
            Vazhdo hapat
            <Icon name="right" />
          </Link>
        </Notice>
      ))}

      {user.shops.length > 1 && (
        <ul className="shop-list" aria-label="Dyqanet e tua">
          {user.shops.map((s) => (
            <li key={s.slug}>
              <strong>{s.name}</strong>
              <small>{s.status === 'draft' ? 'pa publikuar' : `${s.slug}.tezga.shop`}</small>
              <span className="actions">
                <Link to={`/paneli/${s.slug}/produktet`}>Produktet</Link>
                {s.role === 'owner' && <Link to={`/paneli/${s.slug}/nisja`}>{s.status === 'draft' ? 'Hapat' : 'Dyqani'}</Link>}
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="chips filters" role="group" aria-label="Shfaq porositë">
        {FILTERS.map(([value, label]) => (
          <button
            key={label}
            type="button"
            aria-pressed={status === value}
            onClick={() => setParams(value ? { statusi: value } : {}, { replace: true })}
          >
            {label}
            {value && counts?.[value] > 0 && (
              <span className="count">
                <span className="visually-hidden">(</span>
                {counts[value]}
                <span className="visually-hidden"> porosi)</span>
              </span>
            )}
          </button>
        ))}
      </div>

      {error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : !data ? (
        <Skeleton kind="list" />
      ) : data.orders.length === 0 ? (
        <Empty title={status ? 'S’ka porosi me këtë status.' : 'Ende s’ke porosi.'}>
          {!status && <p>Ndaje linkun e dyqanit në Instagram dhe WhatsApp. Porositë dalin këtu.</p>}
        </Empty>
      ) : (
        <ul className="order-list">
          {data.orders.map((o) => (
            <OrderRow
              key={o.id}
              to={`/paneli/porosite/${o.id}`}
              order={o}
              highlight={o.status === 'new'}
              title={
                <span className="who">
                  {o.first_name} {o.last_name} · {o.city}
                </span>
              }
              meta={`${user.shops.length > 1 ? `${o.shop_name} · ` : ''}${dateTime(o.created_at)} · ${o.item_count} copë`}
            />
          ))}
        </ul>
      )}
    </Page>
  )
}
