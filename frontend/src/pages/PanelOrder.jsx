// Flows 1 and 2: one order of the shop. Call the customer, confirm or cancel, ship, complete or returned.
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { post } from '../api.js'
import { useLoad } from '../hooks.js'
import { DeliveryDetails, ErrorBox, Field, Notice, OrderLines, Page, Skeleton, Status, Totals } from '../ui.jsx'

const DONE = {
  confirmed: 'Porosia u konfirmua. Tani përgatite pakon.',
  shipped: 'Porosia u nis. Klienti mori email me korrierin.',
  completed: 'U përfundua. Shitja hyn te shitjet e muajit.',
  returned: 'U shënua e kthyer. Stoku u kthye.',
  cancelled: 'Porosia u anulua. Stoku u kthye dhe klienti mori email.',
}

export default function PanelOrder() {
  const { id } = useParams()
  return <OrderOf key={id} id={id} />
}

function OrderOf({ id }) {
  const { data, error, reload } = useLoad(`/shop/orders/${encodeURIComponent(id)}`)
  const [changed, setChanged] = useState(null)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(null) // 'cancel' | 'ship' | 'return': the small form that is open
  const [form, setForm] = useState({ reason: '', courier_name: '', tracking_code: '' })
  const [errors, setErrors] = useState({})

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

  return (
    <Page title={`Porosia ${o.number}`}>
      <p>
        <Link to="/paneli">← Porositë e dyqanit</Link>
      </p>
      {problem && <Notice>{problem}</Notice>}
      {changed && <Notice kind="ok">{DONE[changed.status]}</Notice>}
      <div className="split">
        <section className="card" aria-label="Produktet">
          <p className="order-head">
            <Status value={o.status} /> {o.shop_name}
          </p>
          <OrderLines lines={o.items} currency={o.currency} />
          <Totals of={o} currency={o.currency} />
        </section>
        <section className="card first-on-phone" aria-label="Klienti">
          <h2>Klienti</h2>
          {o.is_risky && (
            <Notice>
              <strong>Kujdes:</strong> ky numër ka refuzuar {o.refused_count} dërgesa në këtë dyqan. Ti vendos.
            </Notice>
          )}
          <DeliveryDetails order={o} />

          {o.status === 'new' && !open && (
            <>
              <p>Thirre klientin. Nëse e do porosinë, konfirmoje.</p>
              <div className="actions">
                <button type="button" className="btn" disabled={busy} onClick={() => move('confirm')}>
                  {busy ? 'Duke konfirmuar…' : 'Konfirmo'}
                </button>
                <a className="btn plain" href={`tel:${o.phone}`}>
                  Thirre
                </a>
              </div>
            </>
          )}

          {o.status === 'confirmed' && open !== 'cancel' && (
            <form className="step-form appear" onSubmit={(e) => (e.preventDefault(), move('ship', form))} noValidate>
              <h3>Ia dhe korrierit?</h3>
              <Field label="Korrieri" placeholder="p.sh. Postë Express" maxLength={60} {...field('courier_name')} />
              <Field label="Kodi i gjurmimit (nëse ke)" maxLength={60} {...field('tracking_code')} />
              <button className="btn" disabled={busy}>
                {busy ? 'Duke ruajtur…' : 'Nise'}
              </button>
            </form>
          )}

          {o.status === 'shipped' && open !== 'return' && (
            <>
              <p>Korrieri e solli paranë? Përfundoje. Klienti e refuzoi pakon? Shëno që u kthye.</p>
              <div className="actions">
                <button type="button" className="btn" disabled={busy} onClick={() => move('complete')}>
                  Përfundoje
                </button>
                <button type="button" className="btn plain" disabled={busy} onClick={() => setOpen('return')}>
                  U kthye
                </button>
              </div>
            </>
          )}

          {open === 'return' && (
            <div className="step-form appear">
              <p>
                <strong>A u kthye pakoja?</strong> Stoku kthehet, dhe numri {o.phone} merr një dërgesë të refuzuar.
              </p>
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

          {(o.status === 'new' || o.status === 'confirmed') &&
            (open === 'cancel' ? (
              <form className="step-form appear" onSubmit={(e) => (e.preventDefault(), move('cancel', { reason: form.reason }))} noValidate>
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
                <button type="button" className="link-btn" onClick={() => setOpen('cancel')}>
                  Anuloje porosinë
                </button>
              </p>
            ))}
        </section>
      </div>
    </Page>
  )
}
