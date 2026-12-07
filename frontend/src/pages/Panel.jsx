// Step 7: the orders of the shop where this owner or staff member works. New ones first.
import { Link } from 'react-router'
import { useAuth } from '../auth.jsx'
import { dateTime, money } from '../format.js'
import { useLoad } from '../hooks.js'
import { Empty, ErrorBox, Loading, Page, Status } from '../ui.jsx'

export default function Panel() {
  const { user } = useAuth()
  const { data, error, reload } = useLoad('/shop/orders')
  const fresh = data?.orders.filter((o) => o.status === 'new').length ?? 0

  return (
    <Page title={user.shops.map((s) => s.name).join(', ')}>
      {error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : !data ? (
        <Loading text="Duke hapur porositë…" />
      ) : data.orders.length === 0 ? (
        <Empty title="Ende s’ke porosi.">
          <p>Ndaje linkun e dyqanit në Instagram dhe WhatsApp. Porositë dalin këtu.</p>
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
              <li key={o.id}>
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
