// The one place that creates Anthropic clients, so the tests can put a fake in its place and never
// call (or pay for) the real API. The key is ANTHROPIC_API_KEY in backend/.env, never in git.
import Anthropic from '@anthropic-ai/sdk'

const real = (options) => new Anthropic(options)
let make = real

/** A client. options: { apiKey, timeout (ms), maxRetries }. */
export const anthropic = (options = {}) => make(options)

/** For the tests: anthropic() returns what factory(options) returns. Call with nothing to undo. */
export function useAnthropic(factory) {
  make = factory ?? real
}

export const aiKeyConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY)

export { Anthropic }
