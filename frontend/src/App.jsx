// Landing page. Voice: docs/brand-book.md. Pitch and price: docs/business.md.
import { Link } from 'react-router'
import { homeOf, useAuth } from './auth.jsx'
import { Icon } from './icons.jsx'
import { Logo, StallMark } from './Logo.jsx'
import { Dome, Shell } from './ui.jsx'

// Drawn products for the phone below. An illustration, not a real shop.
const GOODS = [
  {
    name: 'Bluzë liri',
    price: '12 €',
    art: (
      <>
        <rect width="100" height="100" fill="#ece5da" />
        <path d="M33 27 44 21q6 7 12 0l11 6 11 15-9 6-3-4v37H35V44l-3 4-9-6z" fill="#fbfaf7" stroke="#1c1c1a" strokeWidth="2" strokeLinejoin="round" />
        <path d="M44 21q6 9 12 0" fill="none" stroke="#1c1c1a" strokeWidth="2" />
      </>
    ),
  },
  {
    name: 'Fustan vere',
    price: '29 €',
    art: (
      <>
        <rect width="100" height="100" fill="#dcebe5" />
        <path d="M42 18v8l-3 8 4 6-17 42h48L57 40l4-6-3-8v-8" fill="#f2a541" stroke="#1c1c1a" strokeWidth="2" strokeLinejoin="round" />
        <path d="M39 34h22" stroke="#1c1c1a" strokeWidth="2" />
      </>
    ),
  },
  {
    name: 'Çantë dore',
    price: '18 €',
    art: (
      <>
        <rect width="100" height="100" fill="#f5e2dc" />
        <path d="M38 44v-6a12 12 0 0 1 24 0v6" fill="none" stroke="#1c1c1a" strokeWidth="2.5" />
        <path d="M24 44h52l-5 34H29z" fill="#b8432a" stroke="#1c1c1a" strokeWidth="2" strokeLinejoin="round" />
        <path d="M44 56h12" stroke="#fbfaf7" strokeWidth="2.5" strokeLinecap="round" />
      </>
    ),
  },
  {
    name: 'Shall',
    price: '9 €',
    art: (
      <>
        <rect width="100" height="100" fill="#e2dfd8" />
        <path d="m30 22 22 4-4 44-20-4z" fill="#1c1c1a" />
        <path d="m52 26 18 6-6 46-16-8z" fill="#45433e" />
        <path d="m31 34 19 4M30 46l19 3M29 58l19 3" stroke="#f2a541" strokeWidth="3" />
        <path d="M30 68l-2 8M35 69l-2 8M40 70l-2 8M45 71l-2 8" stroke="#1c1c1a" strokeWidth="1.5" />
      </>
    ),
  },
]

// A Tezga shop on a phone, with an order arriving. Decorative: everything it shows is said in words on the page.
function Demo() {
  return (
    <div className="demo" aria-hidden="true">
      <div className="demo-phone">
        <div className="demo-screen">
          <div className="demo-bar">
            <span className="logo">
              <StallMark size={24} />
              <span className="wordmark">tezga</span>
            </span>
            <span className="demo-cart">
              <Icon name="bag" />
              <span className="count-dot">2</span>
            </span>
          </div>
          <div className="demo-shop">
            <span className="demo-logo">E</span>
            <span>
              <strong>Butiku Era</strong>
              <small>butiku-era.tezga.shop</small>
            </span>
          </div>
          <div className="demo-grid">
            {GOODS.map((g) => (
              <div className="demo-cell" key={g.name}>
                <svg viewBox="0 0 100 100" width="100" height="100">
                  {g.art}
                </svg>
                <b>{g.name}</b>
                <span>{g.price}</span>
              </div>
            ))}
          </div>
          <div className="demo-total">
            Shporta · 2 copë · 41 €<em>Porosit</em>
          </div>
        </div>
      </div>
      <div className="demo-alert">
        <StallMark size={30} />
        <strong>Ke porosi të re · TZ-1042</strong>
        <span>2 bluza, 24 €, Tetovë. Thirre klientin sot.</span>
      </div>
    </div>
  )
}

export default function App() {
  const { user } = useAuth()
  const start = user && user.role !== 'customer' ? homeOf(user) : '/hap-dyqan'
  const top = (
    <>
      {import.meta.env.DEV && (
        <Link className="shell-link" to="/ai-test">
          AI test
        </Link>
      )}
      {user && user.role !== 'customer' && (
        <Link className="shell-link" to={homeOf(user)}>
          {user.role === 'admin' ? 'Admin' : 'Paneli'}
        </Link>
      )}
    </>
  )

  return (
    <>
      <Shell user={user} top={top} plain />
      <main className="page-main landing">
        <section className="hero" aria-labelledby="tagline">
          <div>
            <h1 className="tagline" id="tagline">
              Dyqani yt online, <span className="accent">sot.</span>
            </h1>
            <p className="pitch">
              Tezga i jep dyqanit tënd të vogël faqen e vet online, në shqip, maqedonisht dhe anglisht, brenda një dite.
              Klientët porosisin me pagesë në dorëzim, dhe çdo porosi të vjen direkt në telefon, në vend që të humbet në DM.
            </p>
            <div className="cta-row">
              <Link className="cta" to={start}>
                Hap dyqanin
                <Icon name="right" />
              </Link>
              <span className="cta-note">14 ditë falas, pa kartelë</span>
            </div>
            <ul className="other-langs" aria-label="Slogani në gjuhët e tjera">
              <li lang="mk">
                <b>MK</b> Твојата продавница онлајн, денес.
              </li>
              <li lang="en">
                <b>EN</b> Your shop online, today.
              </li>
            </ul>
          </div>
          <Demo />
        </section>

        <section className="how-band" aria-labelledby="how-title">
          <h2 className="section-title" id="how-title">
            Nga DM-të te porositë, në tre hapa.
          </h2>
          <ol className="dome-line">
            <li>
              <Dome state="done" />
              <h3>Hap dyqanin</h3>
              <p>Emri, logoja, çmimet e dërgesës dhe produktet e para. Gati brenda një dite.</p>
            </li>
            <li>
              <Dome state="done" />
              <h3>Ndaje linkun</h3>
              <p>Në bio të Instagram-it dhe në statusin e WhatsApp-it. Teksti të vjen gati.</p>
            </li>
            <li>
              <Dome state="now" />
              <h3>Konfirmo porositë</h3>
              <p>Çdo porosi të vjen në telefon. E thërret klientin, e konfirmon, ia jep korrierit.</p>
            </li>
          </ol>
        </section>

        <section className="proof" aria-label="Si punon">
          <article className="card">
            <h3>Porosia të vjen në telefon</h3>
            <p>Në Telegram dhe me email, sapo klienti shtyp Porosit. Asgjë nuk humbet më në DM.</p>
            <div className="message">
              <small>
                <StallMark size={18} /> Tezga · tani
              </small>
              <p>Ke porosi të re: 2 bluza, 24 €, Tetovë. Thirre klientin sot.</p>
            </div>
          </article>
          <article className="card">
            <h3>Çmimi që sheh është çmimi që paguan</h3>
            <p>Ti cakton dërgesën për çdo qytet. Klienti e sheh totalin para se të porosisë, dhe paguan te dera.</p>
            <dl className="city-prices">
              <div>
                <dt>Prishtinë</dt>
                <dd>2 €</dd>
              </div>
              <div>
                <dt>Prizren</dt>
                <dd>3 €</dd>
              </div>
              <div>
                <dt>Qytetet e tjera</dt>
                <dd>4 €</dd>
              </div>
              <div>
                <dt>Dërgesa falas nga</dt>
                <dd>40 €</dd>
              </div>
            </dl>
            <p className="example-note">Shembull. Çmimet i vendos ti.</p>
          </article>
        </section>

        <section className="price-slab" aria-label="Çmimi">
          <p className="price-big">
            15 €<small>në muaj, ose 150 € në vit</small>
          </p>
          <ul className="price-facts">
            <li>
              <Icon name="check" />
              Pa komision për porosi
            </li>
            <li>
              <Icon name="check" />
              14 ditë falas, pa kartelë
            </li>
            <li>
              <Icon name="check" />
              Shqip, maqedonisht dhe anglisht
            </li>
          </ul>
          <Link className="cta" to={start}>
            Hap dyqanin
          </Link>
        </section>
      </main>

      <footer className="site-foot">
        <div className="site-foot-in">
          <Logo size={28} />
          <span>Prishtinë · Prizren · Shkup · Tetovë · Gostivar</span>
        </div>
      </footer>
    </>
  )
}
