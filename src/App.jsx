import { X } from './components/Icons.jsx'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from './navigation.jsx'
import Header from './components/Header.jsx'
import Footer from './components/Footer.jsx'
import Home from './pages/Home.jsx'
import Explore from './pages/Explore.jsx'
import About from './pages/About.jsx'
import Account from './pages/Account.jsx'
import ProductDetails from './pages/ProductDetails.jsx'
import { analyticsConfigured, analyticsPage, hasAnalyticsConsent, productParameters, setAnalyticsConsent, trackEvent } from './services/analytics.js'
import { personalization } from './services/personalization.js'

function readSaved(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(saved) ? saved.filter((value) => typeof value === 'string') : []
  } catch {
    return []
  }
}

function useSavedList(key) {
  const [ids, setIds] = useState(() => readSaved(key))
  function toggle(id) {
    const next = ids.includes(id) ? ids.filter((savedId) => savedId !== id) : [...ids, id]
    setIds(next)
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* Keep the list available for this visit. */ }
  }
  return [ids, toggle]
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
  const { pathname } = useLocation()
  const [wishlist, toggleSaved] = useSavedList('zenkart-wishlist')
  const [bag, toggleBag] = useSavedList('zenkart-bag')
  const [consent, setConsent] = useState(hasAnalyticsConsent)
  const preferences = useRef(null)
  function toggleWishlist(product) {
    if (!wishlist.includes(product.id)) trackEvent('add_to_wishlist', productParameters(product))
    toggleSaved(product.id)
  }

  const wishlistProps = { wishlist, toggleWishlist }
  const productMatch = pathname.match(/^\/product\/([^/]+)$/i)
  let page
  switch (pathname.toLowerCase()) {
    case '/': page = <Home {...wishlistProps} />; break
    case '/explore': page = <Explore {...wishlistProps} bag={bag} />; break
    case '/about': page = <About />; break
    case '/account': page = <Account />; break
    default:
      page = productMatch
        ? <ProductDetails id={productMatch[1]} {...wishlistProps} bag={bag} toggleBag={(product) => toggleBag(product.id)} />
        : <main id="main-content" className="shell interior"><div className="empty-state"><h1>Page unavailable</h1><Link className="button button-primary" to="/">Back to Home</Link></div></main>
  }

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
      {page}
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
