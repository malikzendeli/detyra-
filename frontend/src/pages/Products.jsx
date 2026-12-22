// Flow 3, step 5 (and later): the products of one shop, for its owner and staff.
import { lazy, Suspense, useState } from 'react'
import { useParams } from 'react-router'
import { patch } from '../api.js'
import { money } from '../format.js'
import { useLoad } from '../hooks.js'
import { Icon } from '../icons.jsx'
import { Empty, ErrorBox, Notice, Page, Skeleton } from '../ui.jsx'

const ProductForm = lazy(() => import('./ProductForm.jsx'))

export default function Products() {
  const { slug } = useParams()
  return <ProductsOf key={slug} slug={slug} />
}

function ProductsOf({ slug }) {
  const { data, error, reload } = useLoad(`/my-shops/${encodeURIComponent(slug)}/products`)
  const [changed, setChanged] = useState({}) // id -> product, saved since the list was loaded
  const [added, setAdded] = useState([])
  const [editing, setEditing] = useState(null)
  const [adding, setAdding] = useState(false)
  const [problem, setProblem] = useState('')
  const [saved, setSaved] = useState('')

  if (error) {
    return (
      <Page title="Produktet">
        <ErrorBox error={error} onRetry={reload} />
      </Page>
    )
  }

  const products = data ? [...added, ...data.products].map((p) => changed[p.id] ?? p) : []

  function remember(product, message) {
    setChanged((c) => ({ ...c, [product.id]: product }))
    setSaved(message)
  }

  async function toggle(product) {
    setProblem('')
    try {
      const { product: next } = await patch(`/my-shops/${slug}/products/${product.id}`, { is_active: !product.is_active })
      remember(next, next.is_active ? `${next.name_sq} shitet prapë.` : `${next.name_sq} u fsheh nga dyqani.`)
    } catch (err) {
      setProblem(err.message)
    }
  }

  const addButton = data && !adding && (
    <button
      type="button"
      className="btn small"
      onClick={() => {
        setAdding(true)
        setEditing(null)
        setSaved('')
      }}
    >
      <Icon name="plus" />
      Shto produkt
    </button>
  )

  return (
    <Page
      title="Produktet"
      actions={addButton}
      sub={data && products.length > 0 ? `${products.filter((p) => p.is_active).length} në dyqan, ${products.filter((p) => !p.is_active).length} të fshehur` : undefined}
    >
      {problem && <Notice>{problem}</Notice>}
      {saved && <Notice kind="ok">{saved}</Notice>}
      {!data ? (
        <Skeleton kind="list" />
      ) : (
        <>
          {adding && (
            <Suspense fallback={<Skeleton kind="form" />}>
              <ProductForm
                slug={slug}
                currency={data.currency}
                onSaved={(p) => {
                  setAdded((a) => [p, ...a])
                  setSaved(`${p.name_sq} u shtua.`)
                  setAdding(false)
                }}
                onCancel={() => setAdding(false)}
              />
            </Suspense>
          )}

          {products.length === 0 ? (
            !adding && (
              <Empty title="Ende s’ke produkte.">
                <p>Shto të parin: foto, emri, çmimi dhe sa copë ke.</p>
              </Empty>
            )
          ) : (
            <ul className="product-list">
              {products.map((p) =>
                editing === p.id ? (
                  <li key={p.id} className="product-editing">
                    <Suspense fallback={<Skeleton kind="form" />}>
                      <ProductForm
                        slug={slug}
                        currency={data.currency}
                        product={p}
                        onSaved={(next) => {
                          remember(next, `${next.name_sq} u ruajt.`)
                          setEditing(null)
                        }}
                        onCancel={() => setEditing(null)}
                      />
                    </Suspense>
                  </li>
                ) : (
                  <li key={p.id} className={p.is_active ? 'product-row' : 'product-row hidden-product'}>
                    <span className="thumb" aria-hidden="true">
                      {p.image ? <img src={p.image} alt="" width="56" height="56" loading="lazy" decoding="async" /> : p.name_sq[0]}
                    </span>
                    <span className="product-info">
                      <strong>{p.name_sq}</strong>
                      <small>
                        <span className="money">{money(p.price, data.currency)}</span> · {stockText(p)}
                        {!p.is_active && ' · i fshehur'}
                      </small>
                    </span>
                    <span className="product-actions">
                      <button
                        type="button"
                        className="btn small plain"
                        onClick={() => {
                          setEditing(p.id)
                          setAdding(false)
                          setSaved('')
                        }}
                      >
                        Ndrysho
                      </button>
                      <button type="button" className="link-btn" onClick={() => toggle(p)}>
                        {p.is_active ? 'Fshihe' : 'Shfaqe'}
                      </button>
                    </span>
                  </li>
                ),
              )}
            </ul>
          )}
        </>
      )}
    </Page>
  )
}

function stockText(p) {
  const total = p.variants.reduce((n, v) => n + v.stock, 0)
  if (total === 0) return 'pa stok'
  return p.variants.length > 1 ? `${total} copë në ${p.variants.length} lloje` : `${total} copë`
}
