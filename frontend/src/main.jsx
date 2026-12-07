import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
// Brand fonts, self-hosted as .woff2 (see docs/brand-book.md → Fonts)
import '@fontsource/space-grotesk/700.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/600.css'
import './index.css'
import './flow.css'
import AiTest from './AiTest.jsx'
import App from './App.jsx'
import { AuthProvider } from './auth.jsx'
import Only from './Only.jsx'
import Cart from './pages/Cart.jsx'
import Checkout from './pages/Checkout.jsx'
import MyOrder from './pages/MyOrder.jsx'
import MyOrders from './pages/MyOrders.jsx'
import NotFound from './pages/NotFound.jsx'
import Panel from './pages/Panel.jsx'
import PanelOrder from './pages/PanelOrder.jsx'
import Shop from './pages/Shop.jsx'
import SignIn from './pages/SignIn.jsx'

// Which role opens which page. The same roles as in docs/flow-1.md; the API checks them again.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<App />} />
          <Route path="/kycu" element={<SignIn key="in" />} />
          <Route path="/regjistrohu" element={<SignIn key="up" isNew />} />

          <Route element={<Only roles={['customer']} />}>
            <Route path="/d/:slug" element={<Shop />} />
            <Route path="/d/:slug/shporta" element={<Cart />} />
            <Route path="/d/:slug/porosit" element={<Checkout />} />
            <Route path="/porosite" element={<MyOrders />} />
            <Route path="/porosite/:id" element={<MyOrder />} />
          </Route>

          <Route element={<Only roles={['owner', 'staff']} />}>
            <Route path="/paneli" element={<Panel />} />
            <Route path="/paneli/porosite/:id" element={<PanelOrder />} />
          </Route>

          <Route element={<Only roles={['admin']} />}>
            <Route path="/ai-test" element={<AiTest />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
