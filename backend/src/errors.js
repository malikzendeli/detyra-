// Every error the API sends has the same shape: { error: message for people, code, fields? }.
// Throw an ApiError anywhere in a route; the handler at the end of app.js turns it into JSON.
export class ApiError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message)
    this.status = status
    this.code = code
    this.extra = extra
  }
}

/** 400: one message per wrong form field, e.g. { phone: 'Shkruaj…' }. */
export const invalidFields = (fields) =>
  new ApiError(400, 'INVALID_FIELDS', 'Kontrollo fushat e shënuara.', { fields })

/** 404: also used for things that belong to someone else, so nobody can tell which ids exist. */
export const notFound = (message = 'Nuk u gjet.') => new ApiError(404, 'NOT_FOUND', message)

/** 409: the request is well written, but a business rule says no. */
export const ruleBroken = (code, message, extra) => new ApiError(409, code, message, extra)

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err)
  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: err.message, code: err.code, ...err.extra })
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Kërkesa nuk është JSON i vlefshëm.', code: 'INVALID_JSON' })
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Skedari është shumë i madh (deri në 2 MB).', code: 'TOO_LARGE' })
  }
  if (err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: 'Kërkesë e gabuar.', code: 'BAD_REQUEST' })
  }
  // Details go to the server log only, never to the browser.
  console.error(`${req.method} ${req.path}:`, err)
  res.status(500).json({ error: 'Diçka shkoi keq te ne. Provo prapë pas pak.', code: 'SERVER_ERROR' })
}
