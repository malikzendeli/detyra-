// Step 2: the shop. Photos in a grid, one tap adds to the cart; the quantity changes in the cart.
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useAuth } from '../auth.jsx'
import { money } from '../format.js'
import { useCart, useLoad } from '../hooks.js'
import { Icon } from '../icons.jsx'
import { CartLink, Empty, ErrorBox, Field, Page, Skeleton } from '../ui.jsx'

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
  const count = cart.items.reduce((sum, i) => sum + i.quantity, 0)
  const top = <CartLink slug={slug} count={count} />

  if (error) {
    return (
      <Page title={error.status === 404 ? 'Dyqani nuk u gjet' : 'Dyqani nuk u hap'} top={top}>
        <ErrorBox error={error} onRetry={reload} />
      </Page>
    )
  }
  if (!data) {
    return (
      <Page top={top}>
        <Skeleton kind="shop" />
      </Page>
    )
  }

  const { shop, categories, products } = data
  if (!shop.is_open) {
    return (
      <Page top={top}>
        <ShopHead shop={shop} />
        <Empty title="Mbyllur përkohësisht">
          <p>Ky dyqan nuk merr porosi tani. Provo më vonë.</p>
        </Empty>
      </Page>
    )
  }

  const inCart = (variantId) => cart.items.find((i) => i.variant_id === variantId)?.quantity ?? 0
  // Only for the cart bar. The cart and the order ask the API for the real price.
  const variants = new Map(products.flatMap((p) => p.variants.map((v) => [v.id, v])))
  const subtotal = cart.items.reduce((sum, i) => sum + (variants.get(i.variant_id)?.price ?? 0) * i.quantity, 0)
  const shown = category === null ? products : products.filter((p) => p.category_id === category)

  function add(variantId) {
    const others = cart.items.filter((i) => i.variant_id !== variantId)
    save({ ...cart, items: [...others, { variant_id: variantId, quantity: inCart(variantId) + 1 }] })
  }

  return (
    <Page top={top}>
      <div className={count > 0 ? 'shop with-cart' : 'shop'}>
        <ShopHead shop={shop} />

        {categories.length > 0 && (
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
        )}

        {shown.length === 0 ? (
          <Empty title="Këtu s’ka ende produkte." />
        ) : (
          <ul className="goods" aria-label="Produktet">
            {shown.map((p, i) => (
              <Product key={p.id} product={p} aboveFold={i < 2} currency={shop.currency} inCart={inCart} onAdd={add} />
            ))}
          </ul>
        )}

        {count > 0 && (
          <Link className="cart-bar appear" to={`/d/${slug}/shporta`}>
            <span>
              <strong>Shporta</strong> · {count} copë · <span className="money">{money(subtotal, shop.currency)}</span>
            </span>
            <span className="cart-bar-go">
              Shiko
              <Icon name="right" />
            </span>
          </Link>
        )}
      </div>
    </Page>
  )
}

function ShopHead({ shop }) {
  return (
    <header className="shop-head">
      {shop.logo_url ? (
        <img className="shop-logo" src={shop.logo_url} alt="" width="64" height="64" />
      ) : (
        <span className="shop-logo letter" aria-hidden="true">
          {shop.name[0]}
        </span>
      )}
      <div>
        <h1>{shop.name}</h1>
        <ul className="perks">
          <li>
            <Icon name="cash" />
            Paguan kur të vjen porosia
          </li>
          {shop.free_delivery_threshold !== null && shop.free_delivery_threshold !== undefined && (
            <li>
              <Icon name="truck" />
              Dërgesa falas nga {money(shop.free_delivery_threshold, shop.currency)}
            </li>
          )}
        </ul>
      </div>
    </header>
  )
}

function Product({ product, aboveFold, currency, inCart, onAdd }) {
  const first = product.variants.find((v) => v.stock > 0) ?? product.variants[0]
  const [variantId, setVariantId] = useState(first?.id)
  const [message, setMessage] = useState(null) // { kind, text }

  // "U shtua" goes back to "Shto" after a moment.
  useEffect(() => {
    if (message?.kind !== 'ok') return
    const timer = setTimeout(() => setMessage(null), 1800)
    return () => clearTimeout(timer)
  }, [message])

  const variant = product.variants.find((v) => v.id === variantId)
  const soldOut = product.variants.every((v) => v.stock === 0)

  function submit(e) {
    e.preventDefault()
    const already = inCart(variant.id)
    if (already >= variant.stock) {
      setMessage({ kind: 'bad', text: `Në stok janë ${variant.stock}. I ke të gjitha në shportë.` })
    } else if (already >= 99) {
      setMessage({ kind: 'bad', text: 'Më së shumti 99 copë në një porosi.' })
    } else {
      onAdd(variant.id)
      setMessage({ kind: 'ok', text: 'U shtua' })
    }
  }

  return (
    <li className={soldOut ? 'good sold' : 'good'}>
      <div className="good-photo">
        {product.image ? (
          // The first two are above the fold on a phone; the rest load when the customer scrolls to them.
          <img
            src={product.image}
            alt=""
            width="400"
            height="400"
            loading={aboveFold ? 'eager' : 'lazy'}
            fetchPriority={aboveFold ? 'high' : undefined}
            decoding="async"
          />
        ) : (
          <span className="good-letter" aria-hidden="true">
            {product.name[0]}
          </span>
        )}
        {soldOut && <span className="good-flag">S’ka në stok</span>}
      </div>
      <div className="good-body">
        <h2>{product.name}</h2>
        {product.description && <p className="good-desc">{product.description}</p>}
        {variant && (
          <p className="good-price">
            <span className="money">{money(variant.price, currency)}</span>
            {!soldOut && <small>Në stok: {variant.stock}</small>}
          </p>
        )}
        {!soldOut && (
          <form className="good-add" onSubmit={submit} noValidate>
            {product.variants.length > 1 && (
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
            )}
            <button className={message?.kind === 'ok' ? 'btn small wide added' : 'btn small wide ink'} aria-live="polite">
              {message?.kind === 'ok' ? (
                <>
                  <Icon name="check" />
                  U shtua
                </>
              ) : (
                <>
                  <Icon name="plus" />
                  Shto<span className="visually-hidden"> {product.name} në shportë</span>
                </>
              )}
            </button>
            {message?.kind === 'bad' && <p className="field-error">{message.text}</p>}
          </form>
        )}
      </div>
    </li>
  )
}
