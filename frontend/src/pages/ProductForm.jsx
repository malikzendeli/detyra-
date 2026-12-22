// Flow 3, step 5: add or change a product. Photo, name, price, stock, and the description, which the
// AI can draft from a few notes. The AI only writes text: price and stock are typed by the seller,
// and nothing the AI wrote is used until the seller taps "Prano" and then saves.
import { useEffect, useRef, useState } from 'react'
import { patch, post, stream, upload } from '../api.js'
import { currencySign, moneyInput, parseMoney } from '../format.js'
import { shrinkImage } from '../image.js'
import { Icon } from '../icons.jsx'
import { Field, Notice } from '../ui.jsx'

const empty = { name_sq: '', price: '', stock: '1', description_sq: '', description_mk: '', description_en: '' }

export default function ProductForm({ slug, currency, product, onSaved, onCancel }) {
  const editing = Boolean(product)
  const [form, setForm] = useState(() =>
    editing
      ? {
          ...empty,
          name_sq: product.name_sq,
          price: moneyInput(product.price),
          description_sq: product.description_sq ?? '',
          description_mk: product.description_mk ?? '',
          description_en: product.description_en ?? '',
        }
      : empty,
  )
  const [stocks, setStocks] = useState(() => Object.fromEntries((product?.variants ?? []).map((v) => [v.id, String(v.stock)])))
  const [photo, setPhoto] = useState(null) // { blob, url }
  const [errors, setErrors] = useState({})
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const descriptionRef = useRef(null)

  useEffect(() => () => photo && URL.revokeObjectURL(photo.url), [photo])

  const set = (name) => (e) => {
    setForm({ ...form, [name]: e.target.value })
    setErrors({ ...errors, [name]: undefined })
  }

  async function pickPhoto(e) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const blob = await shrinkImage(file)
      setPhoto({ blob, url: URL.createObjectURL(blob) })
      setErrors({ ...errors, photo: undefined })
    } catch (err) {
      setErrors({ ...errors, photo: err.message })
    }
  }

  function check() {
    const found = {}
    if (form.name_sq.trim().length < 2) found.name_sq = 'Shkruaj emrin e produktit.'
    const price = parseMoney(form.price)
    if (!price) found.price = `Shkruaj çmimin, p.sh. ${currency === 'EUR' ? '12,50' : '850'}.`
    if (!editing && !/^\d{1,5}$/.test(form.stock.trim())) found.stock = 'Shkruaj sa copë ke (0 ose më shumë).'
    for (const [id, value] of Object.entries(stocks)) if (!/^\d{1,5}$/.test(value.trim())) found[`stock-${id}`] = 'Numër, 0 ose më shumë.'
    return { found, price }
  }

  async function submit(e) {
    e.preventDefault()
    const { found, price } = check()
    setErrors(found)
    setProblem('')
    if (Object.keys(found).length) return
    setBusy(true)
    const body = {
      name_sq: form.name_sq,
      price,
      description_sq: form.description_sq,
      description_mk: form.description_mk,
      description_en: form.description_en,
    }
    try {
      let saved = editing
        ? (await patch(`/my-shops/${slug}/products/${product.id}`, {
            ...body,
            variants: Object.entries(stocks).map(([id, value]) => ({ id: Number(id), stock: Number(value) })),
          })).product
        : (await post(`/my-shops/${slug}/products`, { ...body, stock: Number(form.stock) })).product
      if (photo) saved = (await upload(`/my-shops/${slug}/products/${saved.id}/photo`, photo.blob)).product
      onSaved(saved)
      if (!editing) {
        setForm(empty)
        setPhoto(null)
      }
    } catch (err) {
      setErrors(err.fields)
      setProblem(err.message)
    } finally {
      setBusy(false)
    }
  }

  function accept(description) {
    setForm({ ...form, description_sq: description.sq, description_mk: description.mk, description_en: description.en })
    descriptionRef.current?.focus()
  }

  return (
    <form className="card product-form appear" onSubmit={submit} noValidate>
      <h2>{editing ? `Ndrysho: ${product.name_sq}` : 'Produkt i ri'}</h2>
      {problem && <Notice>{problem}</Notice>}

      <div className="photo-pick">
        <div className="photo-preview" aria-hidden="true">
          {photo || product?.image ? <img src={photo?.url ?? product.image} alt="" width="96" height="96" /> : <Icon name="camera" />}
        </div>
        <div className="field">
          <label htmlFor="f-photo">
            <Icon name="camera" />
            {photo || product?.image ? 'Ndrysho foton' : 'Zgjidh foton'}
          </label>
          <input id="f-photo" type="file" accept="image/jpeg,image/png,image/webp,image/heic" onChange={pickPhoto} />
          <p className={errors.photo ? 'field-error' : 'field-hint'}>{errors.photo ?? 'E zvogëlojmë vetë para se ta dërgojmë.'}</p>
        </div>
      </div>

      <Field label="Emri" name="name_sq" maxLength={80} value={form.name_sq} error={errors.name_sq} onChange={set('name_sq')} />
      <div className="two">
        <Field
          label={`Çmimi (${currencySign(currency)})`}
          name="price"
          inputMode="decimal"
          placeholder={currency === 'EUR' ? '12,50' : '850'}
          value={form.price}
          error={errors.price}
          onChange={set('price')}
        />
        {!editing && (
          <Field label="Sa copë ke" name="stock" inputMode="numeric" value={form.stock} error={errors.stock} onChange={set('stock')} />
        )}
      </div>
      {editing && product.variants.length > 0 && (
        <fieldset className="field variants">
          <legend>Stoku</legend>
          {product.variants.map((v) => (
            <Field
              key={v.id}
              label={[v.size, v.color].filter(Boolean).join(' · ') || 'Copë'}
              name={`stock-${v.id}`}
              inputMode="numeric"
              value={stocks[v.id]}
              error={errors[`stock-${v.id}`]}
              onChange={(e) => setStocks({ ...stocks, [v.id]: e.target.value })}
            />
          ))}
        </fieldset>
      )}

      <AiDraft slug={slug} name={form.name_sq} onAccept={accept} />

      <Field
        as="textarea"
        label="Përshkrimi (shqip)"
        name="description_sq"
        rows={3}
        maxLength={1000}
        ref={descriptionRef}
        value={form.description_sq}
        error={errors.description_sq}
        onChange={set('description_sq')}
      />
      <details className="more-langs" open={Boolean(form.description_mk || form.description_en)}>
        <summary>Maqedonisht dhe anglisht</summary>
        <Field as="textarea" label="Опис (македонски)" name="description_mk" rows={3} maxLength={1000} lang="mk" value={form.description_mk} onChange={set('description_mk')} />
        <Field as="textarea" label="Description (English)" name="description_en" rows={3} maxLength={1000} lang="en" value={form.description_en} onChange={set('description_en')} />
      </details>

      <div className="actions">
        <button className="btn" disabled={busy}>
          {busy ? 'Duke ruajtur…' : editing ? 'Ruaj ndryshimet' : 'Shto produktin'}
        </button>
        {onCancel && (
          <button type="button" className="btn plain" onClick={onCancel}>
            Anulo
          </button>
        )}
      </div>
    </form>
  )
}

/** "Shkruaje me AI": notes in, a draft in three languages out, word by word. The seller decides. */
function AiDraft({ slug, name, onAccept }) {
  const [notes, setNotes] = useState('')
  const [state, setState] = useState({ step: 'idle' }) // idle | writing | done | failed
  const stop = useRef(null)

  useEffect(() => () => stop.current?.abort(), [])

  async function write() {
    if (notes.trim().length < 3) return setState({ step: 'failed', message: 'Shkruaj disa fjalë për produktin së pari.' })
    stop.current?.abort()
    const controller = new AbortController()
    stop.current = controller
    setState({ step: 'writing', text: '' })
    let text = ''
    try {
      await stream(
        `/my-shops/${slug}/products/describe`,
        { name, notes },
        (event) => {
          if (event.type === 'text') {
            text += event.text
            setState({ step: 'writing', text })
          } else if (event.type === 'done') {
            setState({ step: 'done', text, ...event })
          } else if (event.type === 'error') {
            setState({ step: 'failed', text, message: event.message, incomplete: Boolean(text) })
          }
        },
        { signal: controller.signal },
      )
      // The connection ended without "done" or "error": what came is incomplete.
      setState((s) => (s.step === 'writing' ? { step: 'failed', text, incomplete: true, message: 'AI u ndal në mes.' } : s))
    } catch (err) {
      if (err.name === 'AbortError') return
      setState({ step: 'failed', message: err.message })
    }
  }

  const { step } = state
  return (
    <section className="ai-box" aria-labelledby="ai-title">
      <h3 id="ai-title">
        <Icon name="pen" />
        Përshkrimi me AI
      </h3>
      <Field
        as="textarea"
        label="Shënimet e tua"
        name="ai-notes"
        rows={2}
        maxLength={2000}
        placeholder="p.sh. liri 100%, e bardhë, S M L, e lehtë për verë"
        hint="AI shkruan vetëm tekstin, në shqip, maqedonisht dhe anglisht. Çmimin dhe stokun i shkruan ti."
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
      <div className="actions">
        <button type="button" className="btn small ink" disabled={step === 'writing'} onClick={write}>
          <Icon name="pen" />
          {step === 'writing' ? 'AI po shkruan…' : step === 'idle' ? 'Shkruaje me AI' : 'Shkruaje prapë'}
        </button>
        {step === 'writing' && (
          <button type="button" className="btn small plain" onClick={() => { stop.current?.abort(); setState({ step: 'idle' }) }}>
            Ndale
          </button>
        )}
      </div>

      {(step === 'writing' || state.text) && step !== 'done' && (
        <p className={`ai-text${step === 'writing' ? ' typing' : ''}`} aria-live="polite">
          {state.text || '…'}
        </p>
      )}

      {step === 'failed' && (
        <Notice>
          {state.incomplete && <strong>E paplotë, prandaj s’mund të pranohet. </strong>}
          {state.message} Forma punon edhe pa AI: shkruaje përshkrimin poshtë.
        </Notice>
      )}

      {step === 'done' && (
        <div className="ai-result appear">
          <p className="field-hint">Kontrolloje dhe ndreqe para se ta pranosh. Ti je përgjegjës për çka shkruan.</p>
          {state.from_cache && <p className="field-hint">I njëjti tekst si herën e kaluar (falas).</p>}
          <dl>
            {[
              ['sq', 'Shqip'],
              ['mk', 'Македонски'],
              ['en', 'English'],
            ].map(([key, label]) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd lang={key}>{state.description[key] || <em>mungon</em>}</dd>
              </div>
            ))}
          </dl>
          {state.unknown_numbers.length > 0 && (
            <Notice>
              Kontrollo: {state.unknown_numbers.join(', ')} nuk janë në shënimet e tua. AI mund t’i ketë shpikur.
            </Notice>
          )}
          {state.looks_like_orders && (
            <Notice>Shënimet kanë diçka që duket si urdhër për AI. AI nuk e ndoqi; kontrolloje tekstin gjithsesi.</Notice>
          )}
          {!state.complete && <Notice>E paplotë, prandaj s’mund të pranohet. Provo prapë.</Notice>}
          <div className="actions">
            <button type="button" className="btn small" disabled={!state.complete} onClick={() => { onAccept(state.description); setState({ step: 'idle' }) }}>
              Prano
            </button>
            <button type="button" className="btn small plain" onClick={() => setState({ step: 'idle' })}>
              Hidhe
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
