// Step 6: one order of the customer. Also the confirmation page right after ordering.
import { Link, useLocation, useParams } from 'react-router'
import { useLoad } from '../hooks.js'
import { DeliveryDetails, ErrorBox, Loading, Notice, OrderLines, Page, Status, Totals } from '../ui.jsx'

export default function MyOrder() {
  const { id } = useParams()
  const { state } = useLocation()
  const { data, error, reload } = useLoad(`/orders/${encodeURIComponent(id)}`)

  if (error) {
    return (
      <Page title={error.status === 404 ? 'Porosia nuk u gjet' : 'Porosia nuk u hap'}>
        <ErrorBox error={error} onRetry={reload} />
        <Link to="/porosite">← Porositë e mia</Link>
      </Page>
    )
  }
  if (!data) {
    return (
      <Page>
        <Loading text="Duke hapur porosinë…" />
      </Page>
    )
  }

  const o = data.order
  return (
    <Page title={`Porosia ${o.number}`}>
      <p>
        <Link to="/porosite">← Porositë e mia</Link>
      </p>
      {state?.placed && o.status === 'new' && (
        <Notice kind="ok">
          <strong>Porosia u dërgua.</strong> {o.shop_name} të thërret në {o.phone} për ta konfirmuar.
        </Notice>
      )}
      <div className="split">
        <section className="card" aria-label="Produktet">
          <p className="order-head">
            <Status value={o.status} /> <Link to={`/d/${o.shop_slug}`}>{o.shop_name}</Link>
          </p>
          <OrderLines lines={o.items} currency={o.currency} />
          <Totals of={o} currency={o.currency} />
        </section>
        <section className="card" aria-label="Dërgesa">
          <h2>Dërgesa</h2>
          <DeliveryDetails order={o} />
        </section>
      </div>
    </Page>
  )
}
