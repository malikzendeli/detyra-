import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
// Brand fonts, self-hosted as .woff2 (see docs/brand-book.md → Fonts)
import '@fontsource/space-grotesk/700.css'
import '@fontsource-variable/geologica'
import '@fontsource-variable/onest'
import './index.css'
import './flow.css'
import App from './App.jsx'
import { AuthProvider } from './auth.jsx'
import Only from './Only.jsx'
import { PageSkeleton } from './ui.jsx'

// Only the landing page is in the first download. Every other screen is its own small file, loaded
// when it is opened; the skeleton shows its shape meanwhile.
const AiTest = lazy(() => import('./AiTest.jsx'))
const Cart = lazy(() => import('./pages/Cart.jsx'))
const Checkout = lazy(() => import('./pages/Checkout.jsx'))
const EmailConfirmed = lazy(() => import('./pages/EmailConfirmed.jsx'))
const MyOrder = lazy(() => import('./pages/MyOrder.jsx'))
const MyOrders = lazy(() => import('./pages/MyOrders.jsx'))
const NotFound = lazy(() => import('./pages/NotFound.jsx'))
const Panel = lazy(() => import('./pages/Panel.jsx'))
const PanelOrder = lazy(() => import('./pages/PanelOrder.jsx'))
const Products = lazy(() => import('./pages/Products.jsx'))
const SellerStart = lazy(() => import('./pages/SellerStart.jsx'))
const Setup = lazy(() => import('./pages/Setup.jsx'))
const Share = lazy(() => import('./pages/Share.jsx'))
const Shop = lazy(() => import('./pages/Shop.jsx'))
const SignIn = lazy(() => import('./pages/SignIn.jsx'))

const wait = (element, kind = 'list') => <Suspense fallback={<PageSkeleton kind={kind} />}>{element}</Suspense>

// Which role opens which page. The same roles as in docs/flow-1.md, flow-2.md, flow-3.md; the API checks them again.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<App />} />
          <Route path="/kycu" element={wait(<SignIn key="in" />, 'form')} />
          <Route path="/regjistrohu" element={wait(<SignIn key="up" isNew />, 'form')} />
          <Route path="/hap-dyqan" element={wait(<SellerStart />, 'form')} />
          <Route path="/email-konfirmuar" element={wait(<EmailConfirmed />, 'form')} />

          <Route element={<Only roles={['customer']} />}>
            <Route path="/d/:slug" element={wait(<Shop />, 'shop')} />
            <Route path="/d/:slug/shporta" element={wait(<Cart />, 'order')} />
            <Route path="/d/:slug/porosit" element={wait(<Checkout />, 'order')} />
            <Route path="/porosite" element={wait(<MyOrders />)} />
            <Route path="/porosite/:id" element={wait(<MyOrder />, 'order')} />
          </Route>

          <Route element={<Only roles={['owner', 'staff']} />}>
            <Route path="/paneli" element={wait(<Panel />)} />
            <Route path="/paneli/porosite/:id" element={wait(<PanelOrder />, 'order')} />
            <Route path="/paneli/:slug/produktet" element={wait(<Products />)} />
          </Route>

          <Route element={<Only roles={['owner']} />}>
            <Route path="/paneli/:slug/nisja" element={wait(<Setup />, 'form')} />
            <Route path="/paneli/:slug/ndaj" element={wait(<Share />, 'form')} />
          </Route>

          <Route element={<Only roles={['admin']} />}>
            <Route path="/ai-test" element={wait(<AiTest />, 'form')} />
          </Route>

          <Route path="*" element={wait(<NotFound />, 'form')} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
