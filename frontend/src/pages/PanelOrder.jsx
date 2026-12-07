// Steps 7 and 8: one order of the shop. Call the customer, then confirm.
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { post } from '../api.js'
import { useLoad } from '../hooks.js'
import { DeliveryDetails, ErrorBox, Loading, Notice, OrderLines, Page, Status, Totals } from '../ui.jsx'

export default function PanelOrder() {
  const { id } = useParams()
  return <OrderOf key={id} id={id} />
}

function OrderOf({ id }) {
  const { data, error, reload } = useLoad(`/shop/orders/${encodeURIComponent(id)}`)
  const [confirmed, setConfirmed] = useState(null)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  if (error) {
    return (
      <Page title={error.status === 404 ? 'Porosia nuk u gjet' : 'Porosia nuk u hap'}>
        <ErrorBox error={error} onRetry={reload} />
        <Link to="/paneli">← Porositë e dyqanit</Link>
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

  const o = confirmed ?? data.order

  async function confirm() {
    setBusy(true)
    setProblem('')
    try {
      const { order } = await post(`/shop/orders/${o.id}/confirm`)
      setConfirmed(order)
    } catch (err) {
      setProblem(err.message)
      if (err.status === 409) reload() // someone else in the shop was faster
    } finally {
      setBusy(false)
    }
  }

  return (
    <Page title={`Porosia ${o.number}`}>
      <p>
        <Link to="/paneli">← Porositë e dyqanit</Link>
      </p>
      {problem && <Notice>{problem}</Notice>}
      {confirmed && (
        <Notice kind="ok">
          <strong>Porosia u konfirmua.</strong> Tani përgatite pakon.
        </Notice>
      )}
      <div className="split">
        <section className="card" aria-label="Produktet">
          <p className="order-head">
            <Status value={o.status} /> {o.shop_name}
          </p>
          <OrderLines lines={o.items} currency={o.currency} />
          <Totals of={o} currency={o.currency} />
        </section>
        <section className="card" aria-label="Klienti">
          <h2>Klienti</h2>
          {o.is_risky && (
            <Notice>
              <strong>Kujdes:</strong> ky numër ka refuzuar {o.refused_count} dërgesa në këtë dyqan. Ti vendos.
            </Notice>
          )}
          <DeliveryDetails order={o} />
          {o.status === 'new' && (
            <>
              <p>Thirre klientin. Nëse e do porosinë, konfirmoje.</p>
              <button type="button" className="btn" disabled={busy} onClick={confirm}>
                {busy ? 'Duke konfirmuar…' : 'Konfirmo'}
              </button>
            </>
          )}
        </section>
      </div>
    </Page>
  )
}
