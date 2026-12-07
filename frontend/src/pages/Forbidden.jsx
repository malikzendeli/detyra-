import { Link } from 'react-router'
import { homeOf, useAuth } from '../auth.jsx'
import { Notice, Page } from '../ui.jsx'

export default function Forbidden() {
  const { user } = useAuth()
  return (
    <Page title="Kjo faqe s’është për ty">
      <Notice>
        <p>Llogaria jote nuk ka leje për këtë faqe.</p>
        <Link className="btn small" to={homeOf(user)}>
          Shko te faqja jote
        </Link>
      </Notice>
    </Page>
  )
}
