// The only place that talks to the API. The session is an httpOnly cookie, so the browser sends it by itself.
export class ApiError extends Error {
  constructor(status, body) {
    super(body.error ?? 'Diçka shkoi keq. Provo prapë pas pak.')
    this.status = status // 0 = the API could not be reached
    this.code = body.code
    this.fields = body.fields ?? {}
    this.items = body.items ?? []
  }
}

let onSignedOut = () => {}
/** Called when the API says the session is over, so the app can go to the sign-in page. */
export const whenSignedOut = (fn) => {
  onSignedOut = fn
}

export async function api(path, { method = 'GET', body } = {}) {
  let res
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, { error: 'S’ka lidhje me serverin. Kontrollo internetin dhe provo prapë.' })
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const error = new ApiError(res.status, data)
    if (error.code === 'SIGNED_OUT') onSignedOut()
    throw error
  }
  return data
}

export const post = (path, body) => api(path, { method: 'POST', body })
