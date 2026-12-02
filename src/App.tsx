import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import Header from './components/Header'
import Footer from './components/Footer'
import Home from './pages/Home'
import Explore from './pages/Explore'
import About from './pages/About'
import Account from './pages/Account'
import ProductDetails from './pages/ProductDetails'
import { type Product } from './data/products'
import { analyticsConfigured, analyticsPage, hasAnalyticsConsent, productParameters, setAnalyticsConsent, trackEvent } from './services/analytics'
import { personalization } from './services/personalization'

function readSaved(key: string): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(saved) ? saved.filter((value): value is string => typeof value === 'string') : []
  } catch {
    return []
  }
}

function useSavedList(key: string) {
  const [ids, setIds] = useState(() => readSaved(key))
  function toggle(id: string) {
    const next = ids.includes(id) ? ids.filter((savedId) => savedId !== id) : [...ids, id]
    setIds(next)
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* Keep the list available for this visit. */ }
  }
  return [ids, toggle] as const
}

// Navigation owns scrolling and page views. Query-only search and filter changes are kept on the same page.
function NavigationEffects() {
  const { pathname, search, key } = useLocation()
  const params = new URLSearchParams(search)
  const section = params.get('section')
  const sectionVisit = section ? key : null
  const mode = params.get('saved') ?? params.get('collection')

  useEffect(() => {
    if (section) document.getElementById(section)?.scrollIntoView()
    else window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, section, sectionVisit, mode])

  useEffect(() => {
    if (pathname === '/account') return
    const page = analyticsPage()
    trackEvent('page_view', page)
    personalization.trackPageView(page)
  }, [pathname, mode])

  return null
}

export default function App() {
  const [wishlist, toggleSaved] = useSavedList('zenkart-wishlist')
  const [bag, toggleBag] = useSavedList('zenkart-bag')
  const [consent, setConsent] = useState(hasAnalyticsConsent)
  const preferences = useRef<HTMLDialogElement>(null)
  function toggleWishlist(product: Product) {
    if (!wishlist.includes(product.id)) trackEvent('add_to_wishlist', productParameters(product))
    toggleSaved(product.id)
  }

  const wishlistProps = { wishlist, toggleWishlist }

  return (
    <>
      <a className="skip-link" href="#main-content" onClick={(event) => {
        event.preventDefault()
        const main = document.getElementById('main-content')
        main?.setAttribute('tabindex', '-1')
        main?.focus()
      }}>Skip to content</a>
      <NavigationEffects />
      <Header wishlistCount={wishlist.length} bagCount={bag.length} />
      <Routes>
        <Route path="/" element={<Home {...wishlistProps} />} />
        <Route path="/explore" element={<Explore {...wishlistProps} bag={bag} />} />
        <Route path="/product/:id" element={<ProductDetails {...wishlistProps} bag={bag} toggleBag={(product) => toggleBag(product.id)} />} />
        <Route path="/about" element={<About />} />
        <Route path="/account" element={<Account />} />
        <Route path="*" element={<main id="main-content" className="shell interior"><div className="empty-state"><h1>Page unavailable</h1><Link className="button button-primary" to="/">Back to Home</Link></div></main>} />
      </Routes>
      <Footer onPreferences={() => {
        setConsent(hasAnalyticsConsent())
        preferences.current?.showModal()
      }} />
      <dialog className="preferences" ref={preferences} aria-labelledby="preferences-title">
        <form method="dialog">
          <div className="dialog-heading"><h2 id="preferences-title">Analytics preferences</h2><button className="icon-button" aria-label="Close preferences"><X size={20} /></button></div>
          <p>{analyticsConfigured ? 'Allow anonymous measurement of how visitors browse and use ZenKart.' : 'Analytics is currently unconfigured. You can still choose and save your preference.'}</p>
          <label className="consent-choice"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} /> Allow analytics</label>
          <button className="button button-primary" onClick={() => setAnalyticsConsent(consent)}>Save preferences</button>
        </form>
      </dialog>
    </>
  )
}
