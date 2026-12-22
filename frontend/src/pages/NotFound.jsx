import { Link } from 'react-router'
import { Empty, Page } from '../ui.jsx'

export default function NotFound() {
  return (
    <Page title="Kjo faqe nuk ekziston">
      <Empty title="Kontrollo linkun.">
        <p>Mund të jetë shkruar gabim, ose faqja nuk është më aty.</p>
        <Link className="btn small" to="/">
          Te faqja e parë
        </Link>
      </Empty>
    </Page>
  )
}
