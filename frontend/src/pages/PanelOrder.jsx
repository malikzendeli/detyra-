// Flows 1 and 2: one order of the shop. The next step comes first: call and confirm, ship, complete or returned.
import { useState } from 'react'
import { useParams } from 'react-router'
import { post } from '../api.js'
import { dateTime, money } from '../format.js'
import { useLoad } from '../hooks.js'
import { Icon } from '../icons.jsx'
import { DeliveryDetails, Domes, ErrorBox, Field, Notice, OrderLines, Page, Skeleton, Status, Timeline, Totals } from '../ui.jsx'

const DONE = {
  confirmed: 'Porosia u konfirmua. Tani përgatite pakon.',
  shipped: 'Porosia u nis. Klienti mori email me korrierin.',
  completed: 'U përfundua. Shitja hyn te shitjet e muajit.',
  returned: 'U shënua e kthyer. Stoku u kthye.',
  cancelled: 'Porosia u anulua. Stoku u kthye dhe klienti mori email.',
}

const back = { to: '/paneli', label: 'Porositë' }

export default function PanelOrder() {
  const { id } = useParams()
  return <OrderOf key={id} id={id} />
}

function OrderOf({ id }) {
  const { data, error, reload } = useLoad(`/shop/orders/${encodeURIComponent(id)}`)
  const [changed, setChanged] = useState(null)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(null) // 'cancel' | 'return': the small form that is open
  const [form, setForm] = useState({ reason: '', courier_name: '', tracking_code: '' })
  const [errors, setErrors] = useState({})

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

  async function move(action, body = {}) {
    setBusy(true)
    setProblem('')
    setErrors({})
    try {
      const { order } = await post(`/shop/orders/${o.id}/${action}`, body)
      setChanged(order)
      setOpen(null)
    } catch (err) {
      setErrors(err.fields)
      setProblem(err.message)
      if (err.status === 409) {
        setChanged(null)
        reload() // someone else in the shop was faster
      }
    } finally {
      setBusy(false)
    }
  }

  const field = (name) => ({
    name,
    value: form[name],
    error: errors[name],
    onChange: (e) => {
      setForm({ ...form, [name]: e.target.value })
      setErrors({ ...errors, [name]: undefined })
    },
  })

  const open_ = o.status === 'new' || o.status === 'confirmed' || o.status === 'shipped'

  return (
    <Page title={`Porosia ${o.number}`} back={back} sub={`${o.shop_name} · ${dateTime(o.created_at)}`}>
      {problem && <Notice>{problem}</Notice>}
      {changed && <Notice kind="ok">{DONE[changed.status]}</Notice>}
      {o.is_risky && (
        <Notice>
          <p>
            <strong>Kujdes:</strong> ky numër ka refuzuar {o.refused_count} dërgesa në këtë dyqan. Ti vendos.
          </p>
        </Notice>
      )}

      <section className={open_ ? 'card now order-now' : 'card order-now'} aria-labelledby="next-title">
        <div className="order-now-head">
          <Domes status={o.status} big />
          <Status value={o.status} />
          <b className="order-now-total money">{money(o.total, o.currency)}</b>
        </div>

        {o.status === 'new' && open !== 'cancel' && (
          <>
            <h2 id="next-title">Thirre klientin, pastaj konfirmoje</h2>
            <p className="next">
              {o.first_name} {o.last_name}, {o.city}. Nëse e do porosinë, konfirmoje sot.
            </p>
            <div className="actions">
              <a className="btn plain" href={`tel:${o.phone}`}>
                <Icon name="phone" />
                Thirre · {o.phone}
              </a>
              <button type="button" className="btn" disabled={busy} onClick={() => move('confirm')}>
                <Icon name="check" />
                {busy ? 'Duke konfirmuar…' : 'Konfirmo'}
              </button>
            </div>
          </>
        )}

        {o.status === 'confirmed' && open !== 'cancel' && (
          <form className="appear" onSubmit={(e) => (e.preventDefault(), move('ship', form))} noValidate>
            <h2 id="next-title">Ia dhe korrierit?</h2>
            <div className="two">
              <Field label="Korrieri" placeholder="p.sh. Postë Express" maxLength={60} {...field('courier_name')} />
              <Field label="Kodi i gjurmimit (nëse ke)" maxLength={60} {...field('tracking_code')} />
            </div>
            <button className="btn" disabled={busy}>
              <Icon name="truck" />
              {busy ? 'Duke ruajtur…' : 'Nise'}
            </button>
          </form>
        )}

        {o.status === 'shipped' && open !== 'return' && (
          <>
            <h2 id="next-title">Korrieri e solli paranë?</h2>
            <p className="next">Përfundoje. Nëse klienti e refuzoi pakon, shëno që u kthye.</p>
            <div className="actions">
              <button type="button" className="btn" disabled={busy} onClick={() => move('complete')}>
                <Icon name="check" />
                Përfundoje
              </button>
              <button type="button" className="btn plain" disabled={busy} onClick={() => setOpen('return')}>
                U kthye
              </button>
            </div>
          </>
        )}

        {open === 'return' && (
          <div className="appear">
            <h2 id="next-title">A u kthye pakoja?</h2>
            <p className="next">Stoku kthehet, dhe numri {o.phone} merr një dërgesë të refuzuar.</p>
            <div className="actions">
              <button type="button" className="btn" disabled={busy} onClick={() => move('return')}>
                Po, u kthye
              </button>
              <button type="button" className="btn plain" onClick={() => setOpen(null)}>
                Jo
              </button>
            </div>
          </div>
        )}

        {(o.status === 'completed' || o.status === 'cancelled' || o.status === 'returned') && (
          <h2 id="next-title" className="next-done">
            {o.status === 'completed' && 'E përfunduar. S’ka më asgjë për të bërë.'}
            {o.status === 'cancelled' && 'E anuluar.'}
            {o.status === 'returned' && 'Pakoja u kthye.'}
          </h2>
        )}

        {(o.status === 'new' || o.status === 'confirmed') &&
          (open === 'cancel' ? (
            <form className="step-form appear" onSubmit={(e) => (e.preventDefault(), move('cancel', { reason: form.reason }))} noValidate>
              <h2 id="next-title">Anuloje porosinë?</h2>
              <Field
                as="textarea"
                rows={2}
                label="Pse po e anulon?"
                hint="Klienti e lexon në email."
                maxLength={200}
                {...field('reason')}
              />
              <div className="actions">
                <button className="btn" disabled={busy}>
                  {busy ? 'Duke anuluar…' : 'Anuloje porosinë'}
                </button>
                <button type="button" className="btn plain" onClick={() => setOpen(null)}>
                  Mos e anulo
                </button>
              </div>
            </form>
          ) : (
            <p className="after-form">
              <button type="button" className="link-btn danger" onClick={() => setOpen('cancel')}>
                Anuloje porosinë
              </button>
            </p>
          ))}
      </section>

      <div className="split order-details">
        <section className="card" aria-labelledby="items-title">
          <h2 id="items-title">Produktet</h2>
          <OrderLines lines={o.items} currency={o.currency} />
          <Totals of={o} currency={o.currency} />
        </section>
        <section className="card" aria-labelledby="customer-title">
          <h2 id="customer-title">Klienti</h2>
          <DeliveryDetails order={o} />
          <Timeline order={o} />
        </section>
      </div>
    </Page>
  )
}
