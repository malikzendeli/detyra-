// Who is signed in. Asked from the API once, when the app opens, and again after signing in.
import { createContext, use, useCallback, useEffect, useState } from 'react'
import { api, post, whenSignedOut } from './api.js'

const AuthContext = createContext(null)
export const useAuth = () => use(AuthContext)

export function AuthProvider({ children }) {
  // user: undefined = not known yet, null = signed out
  const [state, setState] = useState({ user: undefined, error: null })

  const refresh = useCallback(async () => {
    try {
      const { user } = await api('/me')
      setState({ user, error: null })
      return user
    } catch (error) {
      setState(error.status === 401 ? { user: null, error: null } : { user: undefined, error })
      return null
    }
  }, [])

  useEffect(() => {
    whenSignedOut(() => setState({ user: null, error: null }))
    refresh()
  }, [refresh])

  async function signOut() {
    await post('/auth/sign-out', {})
    // A full page load, so nothing of this user stays in memory.
    window.location.assign('/')
  }

  return <AuthContext value={{ ...state, refresh, signOut }}>{children}</AuthContext>
}

/** Where each role starts after signing in. */
export function homeOf(user) {
  if (user.role === 'customer') return '/porosite'
  if (user.role === 'admin') return '/ai-test'
  return '/paneli'
}

/** The page to open after sign-in. Only addresses of this site, never a link to another one. */
export function safeNext(next) {
  if (!next) return null
  try {
    const url = new URL(next, window.location.origin)
    return url.origin === window.location.origin ? url.pathname + url.search : null
  } catch {
    return null
  }
}
