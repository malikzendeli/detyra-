import { Link } from 'react-router'
import { homeOf, useAuth } from '../auth.jsx'
import { Empty, Page } from '../ui.jsx'

export default function Forbidden() {
  const { user } = useAuth()
  return (
    <Page title="Kjo faqe s’është për ty">
      <Empty title="Llogaria jote nuk ka leje për këtë faqe.">
        <p>Je kyçur si {user?.name || user?.email}. Faqja jote është një klik larg.</p>
        <Link className="btn small" to={homeOf(user)}>
          Shko te faqja jote
        </Link>
      </Empty>
    </Page>
  )
}
