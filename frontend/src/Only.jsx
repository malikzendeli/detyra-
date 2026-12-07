// Which pages a role may open. This only hides things: the API checks everything itself.
import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from './auth.jsx'
import Forbidden from './pages/Forbidden.jsx'
import { ErrorBox, Loading, Page } from './ui.jsx'

/** Only for these roles. Signed out: to the sign-in page and back. Wrong role: "not for you". */
export default function Only({ roles }) {
  const { user, error, refresh } = useAuth()
  const { pathname, search } = useLocation()
  if (error) {
    return (
      <Page>
        <ErrorBox error={error} onRetry={refresh} />
      </Page>
    )
  }
  if (user === undefined) {
    return (
      <Page>
        <Loading />
      </Page>
    )
  }
  if (!user) return <Navigate to={`/kycu?next=${encodeURIComponent(pathname + search)}`} replace />
  if (!roles.includes(user.role)) return <Forbidden />
  return <Outlet />
}
