// Step 3: the cart. Change quantities, try a coupon, see the price.
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { post } from '../api.js'
import { useAuth } from '../auth.jsx'
import { money } from '../format.js'
import { useCart, useLoad, useQuote } from '../hooks.js'
import { Icon } from '../icons.jsx'
import { CartLink, Empty, ErrorBox, Field, Page, Skeleton, Steps, Totals } from '../ui.jsx'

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
  const count = cart.items.reduce((sum, i) => sum + i.quantity, 0)
  const top = <CartLink slug={slug} count={count} />
  const back = { to: `/d/${slug}`, label: data ? `Te ${data.shop.name}` : 'Te dyqani' }

  if (error) {
    return (
      <Page title="Shporta" top={top} back={back}>
        <ErrorBox error={error} onRetry={reload} />
      </Page>
    )
  }
  if (!data) {
    return (
      <Page title="Shporta" top={top} back={back}>
        <Skeleton kind="order" />
      </Page>
    )
  }
  if (cart.items.length === 0) {
    return (
      <Page title="Shporta" top={top} back={back}>
        <Empty title="Shporta është bosh.">
          <p>Zgjidh diçka në {data.shop.name} dhe shtyp Shto.</p>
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
    <Page title="Shporta" top={top} back={back}>
      <Steps at={1} />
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
                  <span className="line-photo" aria-hidden="true">
                    {product?.image ? <img src={product.image} alt="" width="56" height="56" loading="lazy" decoding="async" /> : name[0]}
                  </span>
                  <div className="line-name">
                    <strong>{name}</strong>
                    {details && <small>{details.filter(Boolean).join(' · ')}</small>}
                  </div>
                  <span className="line-total money">{variant && money(variant.price * quantity, currency)}</span>
                  <div className="line-controls">
                    <div className="stepper">
                      <button
                        type="button"
                        aria-label={`Më pak: ${name}`}
                        disabled={quantity <= 1}
                        onClick={() => setQuantity(id, quantity - 1)}
                      >
                        <Icon name="minus" />
                      </button>
                      <span aria-live="polite">{quantity}</span>
                      <button
                        type="button"
                        aria-label={`Më shumë: ${name}`}
                        disabled={!variant || quantity >= Math.min(variant.stock, 99)}
                        onClick={() => setQuantity(id, quantity + 1)}
                      >
                        <Icon name="plus" />
                      </button>
                    </div>
                    <button type="button" className="link-btn" aria-label={`Hiqe: ${name}`} onClick={() => remove(id)}>
                      Hiqe
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="card sticky-side summary" aria-label="Çmimi">
          {cart.coupon ? (
            <p className="coupon-on">
              <span>
                Kuponi <strong>{cart.coupon}</strong>
              </span>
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
              <Link className="btn wide" to={`/d/${slug}/porosit`}>
                Vazhdo te adresa
                <Icon name="right" />
              </Link>
            </>
          ) : (
            <Skeleton kind="totals" />
          )}
          <p className="pay-note">
            <Icon name="cash" />
            Tani s’paguan asgjë. Paguan te dera, me para në dorë.
          </p>
        </section>
      </div>
    </Page>
  )
}
