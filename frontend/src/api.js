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

export const put = (path, body) => api(path, { method: 'PUT', body })
export const patch = (path, body) => api(path, { method: 'PATCH', body })

/** Sends a photo (a Blob that is already JPEG, PNG or WebP) as the raw request body. */
export async function upload(path, blob) {
  let res
  try {
    res = await fetch(`/api${path}`, { method: 'POST', headers: { 'Content-Type': blob.type }, body: blob })
  } catch {
    throw new ApiError(0, { error: 'S’ka lidhje me serverin. Kontrollo internetin dhe provo prapë.' })
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, data)
  return data
}

/**
 * POST that answers NDJSON (one JSON object per line), e.g. the AI description.
 * onEvent gets every object as it arrives. A refusal before the first line throws an ApiError.
 */
export async function stream(path, body, onEvent, { signal } = {}) {
  let res
  try {
    res = await fetch(`/api${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    })
  } catch (err) {
    if (err.name === 'AbortError') throw err
    throw new ApiError(0, { error: 'S’ka lidhje me serverin. Kontrollo internetin dhe provo prapë.' })
  }
  if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => ({})))
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let rest = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    rest += value
    const lines = rest.split('\n')
    rest = lines.pop()
    for (const line of lines) if (line.trim()) onEvent(JSON.parse(line))
  }
  if (rest.trim()) onEvent(JSON.parse(rest))
}
