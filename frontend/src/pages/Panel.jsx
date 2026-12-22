// Flow 2, step 3: the orders of the shops where this owner or staff member works, filtered by status.
// Also the way into each shop's products and settings, and the reminder to finish a draft shop.
import { Link, useSearchParams } from 'react-router'
import { useAuth } from '../auth.jsx'
import { dateTime, money } from '../format.js'
import { useLoad } from '../hooks.js'
import { Empty, ErrorBox, Notice, Page, Skeleton, Status } from '../ui.jsx'

const FILTERS = [
  [null, 'Të gjitha'],
  ['new', 'Të reja'],
  ['confirmed', 'Të konfirmuara'],
  ['shipped', 'Të nisura'],
  ['completed', 'Të përfunduara'],
  ['cancelled', 'Të anuluara'],
  ['returned', 'Të kthyera'],
]

export default function Panel() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const status = params.get('statusi')
  const { data, error, reload } = useLoad(`/shop/orders${status ? `?status=${encodeURIComponent(status)}` : ''}`)
  const counts = data?.summary.counts
  const fresh = counts?.new ?? 0
  const drafts = user.shops.filter((s) => s.status === 'draft' && s.role === 'owner')

  return (
    <Page title={user.shops.map((s) => s.name).join(', ')}>
      {drafts.map((s) => (
        <Notice kind="info" key={s.slug}>
          <strong>{s.name} ende s’është publikuar.</strong>{' '}
          <Link to={`/paneli/${s.slug}/nisja`}>Vazhdo hapat →</Link>
        </Notice>
      ))}

      <ul className="shop-cards">
        {user.shops.map((s) => (
          <li key={s.slug} className="card">
            <strong>{s.name}</strong>
            <small>{s.status === 'draft' ? 'pa publikuar' : `${s.slug}.tezga.shop`}</small>
            <span className="actions">
              <Link to={`/paneli/${s.slug}/produktet`}>Produktet</Link>
              {s.role === 'owner' && <Link to={`/paneli/${s.slug}/nisja`}>{s.status === 'draft' ? 'Hapat' : 'Rregullimet'}</Link>}
              {s.role === 'owner' && s.status !== 'draft' && <Link to={`/paneli/${s.slug}/ndaj`}>Ndaje</Link>}
            </span>
          </li>
        ))}
      </ul>

      {data?.summary.sales_this_month.length > 0 && (
        <p className="sales appear">
          Shitje këtë muaj:{' '}
          {data.summary.sales_this_month.map((s) => (
            <strong key={s.currency}>
              {money(s.total, s.currency)} <small>({s.orders} porosi)</small>
            </strong>
          ))}
        </p>
      )}

      <div className="chips filters" role="group" aria-label="Statusi">
        {FILTERS.map(([value, label]) => (
          <button
            key={label}
            type="button"
            aria-pressed={status === value}
            onClick={() => setParams(value ? { statusi: value } : {}, { replace: true })}
          >
            {label}
            {value && counts?.[value] > 0 && <span className="count"><span className="visually-hidden">(</span>{counts[value]}<span className="visually-hidden"> porosi)</span></span>}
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
        <>
          <div className="bar">
            <p className="lead">
              {fresh === 0 && 'S’ke porosi të reja.'}
              {fresh === 1 && 'Ke 1 porosi të re. Thirre klientin sot.'}
              {fresh > 1 && `Ke ${fresh} porosi të reja. Thirri klientët sot.`}
            </p>
            <button type="button" className="btn small plain" onClick={reload}>
              Rifresko
            </button>
          </div>
          <ul className="order-list">
            {data.orders.map((o) => (
              <li key={o.id} className="appear">
                <Link className="card" to={`/paneli/porosite/${o.id}`}>
                  <span>
                    <strong>{o.number}</strong> · {o.first_name} {o.last_name}, {o.city}
                    <small>
                      {user.shops.length > 1 && `${o.shop_name} · `}
                      {dateTime(o.created_at)} · {o.item_count} copë
                    </small>
                  </span>
                  <span className="order-right">
                    {money(o.total, o.currency)} <Status value={o.status} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Page>
  )
}
