import { useCallback, useEffect, useState } from 'react'
import { api, post } from './api.js'

/** GET something when the page opens. Returns { data, error, reload }; both empty = still loading. */
export function useLoad(path) {
  const [state, setState] = useState({})
  const [tries, setTries] = useState(0)
  useEffect(() => {
    let old = false
    api(path).then(
      (data) => old || setState({ path, data }),
      (error) => old || setState({ path, error }),
    )
    return () => {
      old = true
    }
  }, [path, tries])
  const reload = useCallback(() => {
    setState({})
    setTries((n) => n + 1)
  }, [])
  // An answer for the previous address is not an answer for this one.
  return state.path === path ? { ...state, reload } : { reload }
}

/** The cart of one user in one shop, kept in this browser. Only variant ids and quantities: prices come from the API. */
export function useCart(userId, slug) {
  const key = `tezga-cart:${userId}:${slug}`
  const [cart, setCart] = useState(() => readCart(key))
  const save = useCallback(
    (next) => {
      localStorage.setItem(key, JSON.stringify(next))
      setCart(next)
    },
    [key],
  )
  // Empties the stored cart without redrawing the page we are about to leave.
  const forget = useCallback(() => localStorage.removeItem(key), [key])
  return { cart, save, forget }
}

function readCart(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    if (Array.isArray(saved?.items)) return { items: saved.items, coupon: saved.coupon ?? '' }
  } catch {
    // broken storage = empty cart
  }
  return { items: [], coupon: '' }
}

/** Asks the API what this cart costs, again each time something changes. */
export function useQuote(slug, { items, coupon, city = '' }) {
  const body = JSON.stringify({ items, coupon, city })
  const [state, setState] = useState({})
  const [tries, setTries] = useState(0)
  const empty = items.length === 0
  useEffect(() => {
    if (empty) return
    let old = false
    const timer = setTimeout(() => {
      post(`/shops/${slug}/quote`, JSON.parse(body)).then(
        (quote) => old || setState({ body, quote }),
        (error) => old || setState({ body, error }),
      )
    }, 250)
    return () => {
      old = true
      clearTimeout(timer)
    }
  }, [slug, body, empty, tries])
  const reload = useCallback(() => {
    setState({})
    setTries((n) => n + 1)
  }, [])
  // A total for an older cart is never shown as the total of this one.
  return state.body === body ? { ...state, reload } : { reload }
}
