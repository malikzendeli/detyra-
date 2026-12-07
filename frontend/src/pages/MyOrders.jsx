// Step 6: the customer's own orders.
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { dateTime, money } from '../format.js'
import { useLoad } from '../hooks.js'
import { Empty, ErrorBox, Field, Loading, Page, Status } from '../ui.jsx'

export default function MyOrders() {
  const { data, error, reload } = useLoad('/orders')
  return (
    <Page title="Porositë e mia">
      {error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : !data ? (
        <Loading text="Duke hapur porositë…" />
      ) : data.orders.length === 0 ? (
        <Empty title="Ende s’ke porosi.">
          <p>Hape linkun që ta ka dërguar dyqani, ose shkruaje adresën e tij këtu poshtë.</p>
        </Empty>
      ) : (
        <ul className="order-list">
          {data.orders.map((o) => (
            <li key={o.id}>
              <Link className="card" to={`/porosite/${o.id}`}>
                <span>
                  <strong>{o.number}</strong> · {o.shop_name}
                  <small>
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
      )}
      {data && <OpenShop />}
    </Page>
  )
}

// There is no list of shops on purpose: Tezga is not a marketplace. The customer comes with a shop's address.
function OpenShop() {
  const navigate = useNavigate()
  const [address, setAddress] = useState('')
  const [problem, setProblem] = useState('')

  function submit(e) {
    e.preventDefault()
    const slug = address
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\.tezga\.shop.*$/, '')
    if (!/^[a-z0-9-]{3,30}$/.test(slug)) return setProblem('Shkruaj adresën e dyqanit, p.sh. butiku-era.')
    navigate(`/d/${slug}`)
  }

  return (
    <form className="card narrow open-shop" onSubmit={submit} noValidate>
      <Field
        label="Adresa e dyqanit"
        name="shop"
        placeholder="butiku-era"
        value={address}
        error={problem}
        onChange={(e) => setAddress(e.target.value)}
      />
      <button className="btn small">Hape dyqanin</button>
    </form>
  )
}
