// Flow 3, step 3: where the link in the "confirm your email" email lands.
import { useEffect } from 'react'
import { Link, useSearchParams } from 'react-router'
import { homeOf, useAuth } from '../auth.jsx'
import { Empty, Page, VerifyEmail } from '../ui.jsx'

export default function EmailConfirmed() {
  const [params] = useSearchParams()
  const { user, refresh } = useAuth()
  const failed = params.has('error')

  // The link may have signed us in or changed email_verified: ask the API again.
  useEffect(() => {
    refresh()
  }, [refresh])

  const next = user?.shops.find((s) => s.role === 'owner')
  const to = next ? `/paneli/${next.slug}/nisja` : user ? homeOf(user) : '/kycu'

  return (
    <Page title={failed ? 'Lidhja nuk punoi' : 'Email-i u konfirmua'}>
      {failed ? (
        <section className="card narrow-wide appear">
          <p className="lead">Lidhja ka skaduar (vlen 1 orë) ose është përdorur tashmë.</p>
          {user ? <VerifyEmail /> : <p>Kyçu dhe dërgoje prapë nga paneli.</p>}
          <div className="actions">
            <Link className="btn small" to={to}>
              Vazhdo
            </Link>
          </div>
        </section>
      ) : (
        <Empty title="Faleminderit! Email-i yt është konfirmuar.">
          <p>{next ? 'Tani mund ta publikosh dyqanin kur të jesh gati.' : 'Gjithçka është në rregull.'}</p>
          <Link className="btn small" to={to}>
            {next ? 'Vazhdo me dyqanin' : 'Vazhdo'}
          </Link>
        </Empty>
      )}
    </Page>
  )
}
