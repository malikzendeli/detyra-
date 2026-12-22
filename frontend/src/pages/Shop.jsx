// Step 2: the shop. Pick a variant and a quantity, add to the cart.
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useAuth } from '../auth.jsx'
import { money } from '../format.js'
import { useCart, useLoad } from '../hooks.js'
import { Empty, ErrorBox, Field, Notice, Page, Skeleton } from '../ui.jsx'

const COLOURS = ['img-a', 'img-b', 'img-c', 'img-d'] // for products without a photo
const label = (v) => [v.size, v.color].filter(Boolean).join(' · ') || 'Standard'

export default function Shop() {
  const { slug } = useParams()
  return <ShopOf key={slug} slug={slug} />
}

function ShopOf({ slug }) {
  const { user } = useAuth()
  const { data, error, reload } = useLoad(`/shops/${encodeURIComponent(slug)}`)
  const { cart, save } = useCart(user.id, slug)
  const [category, setCategory] = useState(null)

  if (error) {
    return (
      <Page title={error.status === 404 ? 'Dyqani nuk u gjet' : 'Dyqani nuk u hap'}>
        <ErrorBox error={error} onRetry={reload} />
      </Page>
    )
  }
  if (!data) {
    return (
      <Page>
        <Skeleton kind="shop" />
      </Page>
    )
  }

  const { shop, categories, products } = data
  if (!shop.is_open) {
    return (
      <Page title={shop.name}>
        <Empty title="Mbyllur përkohësisht">
          <p>Ky dyqan nuk merr porosi tani. Provo më vonë.</p>
        </Empty>
      </Page>
    )
  }

  const inCart = (variantId) => cart.items.find((i) => i.variant_id === variantId)?.quantity ?? 0
  const count = cart.items.reduce((sum, i) => sum + i.quantity, 0)
  // Only for the cart bar. The cart and the order ask the API for the real price.
  const variants = new Map(products.flatMap((p) => p.variants.map((v) => [v.id, v])))
  const subtotal = cart.items.reduce((sum, i) => sum + (variants.get(i.variant_id)?.price ?? 0) * i.quantity, 0)
  const shown = category === null ? products : products.filter((p) => p.category_id === category)

  function add(variantId, quantity) {
    const others = cart.items.filter((i) => i.variant_id !== variantId)
    save({ ...cart, items: [...others, { variant_id: variantId, quantity: inCart(variantId) + quantity }] })
  }

  return (
    <Page>
      <div className="shop-head">
        {shop.logo_url && <img className="shop-logo" src={shop.logo_url} alt="" width="64" height="64" />}
        <h1>{shop.name}</h1>
      </div>
      <ul className="perks">
        <li>Paguan kur të vjen porosia</li>
        {shop.free_delivery_threshold !== null && (
          <li>Dërgesa falas nga {money(shop.free_delivery_threshold, shop.currency)}</li>
        )}
      </ul>

      <div className="bar">
        <div className="chips" role="group" aria-label="Kategoritë">
          <button type="button" aria-pressed={category === null} onClick={() => setCategory(null)}>
            Të gjitha
          </button>
          {categories.map((c) => (
            <button key={c.id} type="button" aria-pressed={category === c.id} onClick={() => setCategory(c.id)}>
              {c.name}
            </button>
          ))}
        </div>
        <Link className="btn small cart-top" to={`/d/${slug}/shporta`}>
          Shporta ({count})
        </Link>
      </div>

      {shown.length === 0 ? (
        <Empty title="Këtu s’ka ende produkte." />
      ) : (
        <div className="goods">
          {shown.map((p, i) => (
            <Product
              key={p.id}
              product={p}
              colour={COLOURS[products.indexOf(p) % COLOURS.length]}
              aboveFold={i < 2}
              currency={shop.currency}
              inCart={inCart}
              onAdd={add}
            />
          ))}
        </div>
      )}

      {count > 0 && (
        <Link className="cart-bar" to={`/d/${slug}/shporta`}>
          <span>
            <strong>Shporta</strong> · {count} copë · {money(subtotal, shop.currency)}
          </span>
          <span aria-hidden="true">Shiko →</span>
        </Link>
      )}
    </Page>
  )
}

function Product({ product, colour, aboveFold, currency, inCart, onAdd }) {
  const first = product.variants.find((v) => v.stock > 0) ?? product.variants[0]
  const [variantId, setVariantId] = useState(first?.id)
  const [quantity, setQuantity] = useState('1')
  const [message, setMessage] = useState(null)

  const variant = product.variants.find((v) => v.id === variantId)
  const soldOut = product.variants.every((v) => v.stock === 0)

  function submit(e) {
    e.preventDefault()
    const n = Number(quantity)
    const already = inCart(variant.id)
    const left = variant.stock - already
    if (!Number.isInteger(n) || n < 1) {
      setMessage({ kind: 'bad', text: 'Shkruaj një numër nga 1 e lart.' })
    } else if (n > left) {
      const more = left > 0 ? `Mund të shtosh edhe ${left}.` : 'I ke të gjitha në shportë.'
      setMessage({ kind: 'bad', text: `Në stok janë ${variant.stock}.${already ? ` ${more}` : ''}` })
    } else if (already + n > 99) {
      setMessage({ kind: 'bad', text: 'Më së shumti 99 copë në një porosi.' })
    } else {
      onAdd(variant.id, n)
      setQuantity('1')
      setMessage({ kind: 'ok', text: 'U shtua në shportë.' })
    }
  }

  return (
    <article className="card good">
      <div className="good-head">
        {product.image ? (
          // The first two are above the fold on a phone; the rest load when the customer scrolls to them.
          <img
            className="good-img photo"
            src={product.image}
            alt=""
            width="400"
            height="300"
            loading={aboveFold ? 'eager' : 'lazy'}
            fetchPriority={aboveFold ? 'high' : undefined}
            decoding="async"
          />
        ) : (
          <div className={`good-img ${colour}`} aria-hidden="true">
            {product.name[0]}
          </div>
        )}
        <div>
          <h2>{product.name}</h2>
          {product.description && <p>{product.description}</p>}
          {variant && (
            <p className="price-row">
              <span className="price">{money(variant.price, currency)}</span>
              {!soldOut && <span className="stock">Në stok: {variant.stock}</span>}
            </p>
          )}
        </div>
      </div>

      {soldOut ? (
        <p className="sold-out">S’ka në stok</p>
      ) : (
        <form onSubmit={submit} noValidate>
          <div className="good-pick">
            <Field
              as="select"
              label="Lloji"
              name={`variant-${product.id}`}
              value={variantId}
              onChange={(e) => {
                setVariantId(Number(e.target.value))
                setMessage(null)
              }}
            >
              {product.variants.map((v) => (
                <option key={v.id} value={v.id} disabled={v.stock === 0}>
                  {label(v)}
                  {v.stock === 0 ? ' (s’ka)' : ''}
                </option>
              ))}
            </Field>
            <Field
              label="Sasia"
              name={`quantity-${product.id}`}
              type="number"
              inputMode="numeric"
              min="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </div>
          <button className="btn small add">Shto në shportë</button>
          {message && <Notice kind={message.kind}>{message.text}</Notice>}
        </form>
      )}
    </article>
  )
}
