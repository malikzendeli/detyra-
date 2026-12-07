import { Link } from 'react-router'
import { Empty, Page } from '../ui.jsx'

export default function NotFound() {
  return (
    <Page title="Kjo faqe nuk ekziston">
      <Empty title="Kontrollo linkun.">
        <Link className="btn small" to="/">
          Te faqja e parë
        </Link>
      </Empty>
    </Page>
  )
}
