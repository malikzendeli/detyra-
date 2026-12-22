// Step 6: the customer's own orders.
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { dateTime } from '../format.js'
import { useLoad } from '../hooks.js'
import { Icon } from '../icons.jsx'
import { Empty, ErrorBox, Field, OrderRow, Page, Skeleton } from '../ui.jsx'

export default function MyOrders() {
  const { data, error, reload } = useLoad('/orders')
  return (
    <Page title="Porositë e mia">
      {error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : !data ? (
        <Skeleton />
      ) : data.orders.length === 0 ? (
        <Empty title="Ende s’ke porosi.">
          <p>Hape linkun që ta ka dërguar dyqani, ose shkruaje adresën e tij këtu poshtë.</p>
        </Empty>
      ) : (
        <ul className="order-list">
          {data.orders.map((o) => (
            <OrderRow
              key={o.id}
              to={`/porosite/${o.id}`}
              order={o}
              title={`· ${o.shop_name}`}
              meta={`${dateTime(o.created_at)} · ${o.item_count} copë`}
            />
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
    <form className="open-shop" onSubmit={submit} noValidate>
      <Field
        label="Hap një dyqan me adresën e tij"
        name="shop"
        placeholder="butiku-era"
        autoCapitalize="none"
        spellCheck={false}
        value={address}
        error={problem}
        onChange={(e) => setAddress(e.target.value)}
      />
      <button className="btn ink small">
        Hape
        <Icon name="right" />
      </button>
    </form>
  )
}
