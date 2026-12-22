// Step 3: the cart. Change quantities, try a coupon, see the price.
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { post } from '../api.js'
import { useAuth } from '../auth.jsx'
import { money } from '../format.js'
import { useCart, useLoad, useQuote } from '../hooks.js'
import { Empty, ErrorBox, Field, Notice, Page, Skeleton, Steps, Totals } from '../ui.jsx'

export default function Cart() {
  const { slug } = useParams()
  return <CartOf key={slug} slug={slug} />
}

function CartOf({ slug }) {
  const { user } = useAuth()
  const { data, error, reload } = useLoad(`/shops/${encodeURIComponent(slug)}`)
  const { cart, save } = useCart(user.id, slug)
  const { quote, error: quoteError, reload: requote } = useQuote(slug, cart)
  const [code, setCode] = useState('')
  const [couponError, setCouponError] = useState('')
  const [checking, setChecking] = useState(false)

  if (error) {
    return (
      <Page title="Shporta">
        <ErrorBox error={error} onRetry={reload} />
      </Page>
    )
  }
  if (!data) {
    return (
      <Page title="Shporta">
        <Skeleton kind="order" />
      </Page>
    )
  }
  if (cart.items.length === 0) {
    return (
      <Page title="Shporta">
        <Empty title="Shporta është bosh.">
          <Link className="btn small" to={`/d/${slug}`}>
            Shiko produktet
          </Link>
        </Empty>
      </Page>
    )
  }

  const { currency } = data.shop
  const setQuantity = (id, quantity) =>
    save({ ...cart, items: cart.items.map((i) => (i.variant_id === id ? { ...i, quantity } : i)) })
  const remove = (id) => save({ ...cart, items: cart.items.filter((i) => i.variant_id !== id) })

  // After "not enough stock": lower each line to what is left, drop what is gone.
  function fitToStock() {
    const left = new Map(quoteError.items.map((i) => [i.variant_id, i.available]))
    const items = cart.items
      .map((i) => ({ ...i, quantity: Math.min(i.quantity, left.get(i.variant_id) ?? i.quantity) }))
      .filter((i) => i.quantity > 0)
    save({ ...cart, items })
    reload()
  }

  async function applyCoupon(e) {
    e.preventDefault()
    if (!code.trim()) return setCouponError('Shkruaj kodin e kuponit.')
    setChecking(true)
    setCouponError('')
    try {
      const { coupon } = await post(`/shops/${slug}/quote`, { items: cart.items, coupon: code })
      save({ ...cart, coupon })
      setCode('')
    } catch (err) {
      setCouponError(err.fields.coupon ?? err.message)
    } finally {
      setChecking(false)
    }
  }

  return (
    <Page title="Shporta">
      <Steps at={1} />
      <p>
        <Link to={`/d/${slug}`}>← Te {data.shop.name}</Link>
      </p>
      <div className="split">
        <section className="card" aria-label="Produktet">
          <ul className="cart-lines">
            {cart.items.map(({ variant_id: id, quantity }) => {
              const product = data.products.find((p) => p.variants.some((v) => v.id === id))
              const variant = product?.variants.find((v) => v.id === id)
              const name = product?.name ?? 'Produkt që nuk shitet më'
              const details = variant && [variant.size, variant.color, money(variant.price, currency)]
              return (
                <li key={id}>
                  <div>
                    <strong>{name}</strong>
                    {details && <small>{details.filter(Boolean).join(' · ')}</small>}
                  </div>
                  <span className="line-total">{variant && money(variant.price * quantity, currency)}</span>
                  <div className="stepper">
                    <button
                      type="button"
                      aria-label={`Më pak: ${name}`}
                      disabled={quantity <= 1}
                      onClick={() => setQuantity(id, quantity - 1)}
                    >
                      −
                    </button>
                    <span>{quantity}</span>
                    <button
                      type="button"
                      aria-label={`Më shumë: ${name}`}
                      disabled={!variant || quantity >= Math.min(variant.stock, 99)}
                      onClick={() => setQuantity(id, quantity + 1)}
                    >
                      +
                    </button>
                  </div>
                  <button type="button" className="link-btn" aria-label={`Hiqe: ${name}`} onClick={() => remove(id)}>
                    Hiqe
                  </button>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="card" aria-label="Çmimi">
          {cart.coupon ? (
            <p className="coupon-on">
              Kuponi <strong>{cart.coupon}</strong>
              <button type="button" className="link-btn" onClick={() => save({ ...cart, coupon: '' })}>
                Hiqe kuponin
              </button>
            </p>
          ) : (
            <form className="coupon" onSubmit={applyCoupon} noValidate>
              <Field
                label="Kuponi (nëse ke)"
                name="coupon"
                value={code}
                maxLength={40}
                error={couponError}
                onChange={(e) => setCode(e.target.value)}
              />
              <button className="btn small plain" disabled={checking}>
                {checking ? 'Prit…' : 'Përdore'}
              </button>
            </form>
          )}

          {quoteError ? (
            <>
              <ErrorBox error={quoteError} onRetry={quoteError.status === 409 ? undefined : requote} />
              {quoteError.items.length > 0 && (
                <button type="button" className="btn small" onClick={fitToStock}>
                  Përshtate shportën
                </button>
              )}
            </>
          ) : quote ? (
            <>
              <Totals of={quote} currency={currency} />
              <Link className="btn" to={`/d/${slug}/porosit`}>
                Vazhdo te adresa
              </Link>
            </>
          ) : (
            <Skeleton kind="totals" />
          )}
          <Notice kind="info">Tani s’paguan asgjë. Paguan te dera, me para në dorë.</Notice>
        </section>
      </div>
    </Page>
  )
}
