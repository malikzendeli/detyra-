// Flows 1 and 2: one order of the customer. Also the confirmation page right after ordering.
// While the order is new the customer can cancel it; after that only by calling the shop (rule 4).
import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { post } from '../api.js'
import { dateTime } from '../format.js'
import { useLoad } from '../hooks.js'
import { Icon } from '../icons.jsx'
import { DeliveryDetails, Domes, ErrorBox, Field, Notice, OrderLines, Page, Skeleton, Status, Steps, Timeline, Totals } from '../ui.jsx'

const NEXT = {
  new: (o) => `${o.shop_name} të thërret në ${o.phone} për ta konfirmuar.`,
  confirmed: () => 'Dyqani po e përgatit pakon. Të shkruajmë kur të niset.',
  shipped: () => 'Pakoja është rrugës. Paguan te dera, kur ta marrësh.',
  completed: () => 'E more. Faleminderit!',
  cancelled: () => 'Kjo porosi është anuluar. S’paguan asgjë.',
  returned: () => 'Pakoja u kthye te dyqani.',
}

const back = { to: '/porosite', label: 'Porositë e mia' }

export default function MyOrder() {
  const { id } = useParams()
  return <OrderOf key={id} id={id} />
}

function OrderOf({ id }) {
  const { state } = useLocation()
  const { data, error, reload } = useLoad(`/orders/${encodeURIComponent(id)}`)
  const [changed, setChanged] = useState(null)
  const [asking, setAsking] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  if (error) {
    return (
      <Page title={error.status === 404 ? 'Porosia nuk u gjet' : 'Porosia nuk u hap'} back={back}>
        <ErrorBox error={error} onRetry={reload} />
      </Page>
    )
  }
  if (!data) {
    return (
      <Page back={back}>
        <Skeleton kind="order" />
      </Page>
    )
  }

  const o = changed ?? data.order
  const placed = state?.placed && o.status === 'new' && !changed

  async function cancel(e) {
    e.preventDefault()
    setBusy(true)
    setProblem('')
    try {
      const { order } = await post(`/orders/${o.id}/cancel`, { reason })
      setChanged(order)
      setAsking(false)
    } catch (err) {
      setProblem(err.message)
      if (err.status === 409) {
        setAsking(false)
        reload() // the shop confirmed it in the meantime
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <Page
      title={`Porosia ${o.number}`}
      back={back}
      sub={
        <>
          <Link to={`/d/${o.shop_slug}`}>{o.shop_name}</Link> · {dateTime(o.created_at)}
        </>
      }
    >
      {state?.placed && <Steps at={3} />}
      {problem && <Notice>{problem}</Notice>}
      {placed && (
        <Notice kind="ok">
          <strong>Porosia u dërgua.</strong> Të dërguam edhe një email.
        </Notice>
      )}
      {changed && <Notice kind="ok">E anulove porosinë. Dyqani e mori vesh.</Notice>}

      <section className="card now order-now" aria-label="Ku është porosia">
        <div className="order-now-head">
          <Domes status={o.status} big />
          <Status value={o.status} />
        </div>
        <p className="next">{NEXT[o.status](o)}</p>

        {o.status === 'new' &&
          (asking ? (
            <form className="step-form appear" onSubmit={cancel} noValidate>
              <Field
                as="textarea"
                rows={2}
                label="Pse po e anulon? (s’është e detyrueshme)"
                name="reason"
                maxLength={200}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              <div className="actions">
                <button className="btn small" disabled={busy}>
                  {busy ? 'Duke anuluar…' : 'Po, anuloje'}
                </button>
                <button type="button" className="btn small plain" onClick={() => setAsking(false)}>
                  Jo, mbaje
                </button>
              </div>
            </form>
          ) : (
            <p className="after-form">
              <button type="button" className="link-btn danger" onClick={() => setAsking(true)}>
                Anuloje porosinë
              </button>
            </p>
          ))}

        {(o.status === 'confirmed' || o.status === 'shipped') && o.shop_phone && (
          <p className="after-form call-shop">
            Ndryshove mendje? Thirre dyqanin:
            <a className="btn small plain" href={`tel:${o.shop_phone}`}>
              <Icon name="phone" />
              {o.shop_phone}
            </a>
          </p>
        )}
      </section>

      <div className="split order-details">
        <section className="card" aria-labelledby="items-title">
          <h2 id="items-title">Çfarë porosite</h2>
          <OrderLines lines={o.items} currency={o.currency} />
          <Totals of={o} currency={o.currency} />
        </section>
        <section className="card" aria-labelledby="delivery-title">
          <h2 id="delivery-title">Dërgesa</h2>
          <DeliveryDetails order={o} />
          <Timeline order={o} />
        </section>
      </div>
    </Page>
  )
}
