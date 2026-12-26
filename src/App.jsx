import { CardSkeletons } from './components/Discovery.jsx'
import { X } from './components/Icons.jsx'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { orderRoute, Link, navigate, useLocation } from './navigation.jsx'
import Header from './components/Header.jsx'
import Footer from './components/Footer.jsx'
import Home from './pages/Home.jsx'
import Explore from './pages/Explore.jsx'
import About from './pages/About.jsx'
import Account from './pages/Account.jsx'
import { Cart, Checkout, Orders } from './pages/Commerce.jsx'
import ProductDetails from './pages/ProductDetails.jsx'
import { useCart } from './services/cart.js'
import { authPath, useSession } from './services/session.js'
import { useWishlist } from './services/wishlist.js'
import { products } from './data/products.js'
import {
  analyticsPage, getSalesforceConsent, hasAnalyticsConsent, hasSavedCookiePreferences, rememberCookiePreferences,
  setAnalyticsConsent, saveSalesforceChoice, subscribeSalesforceConsent, trackEvent, trackSalesforcePage,
  trackSalesforceProfile, trackSalesforceContactPointEmail,
} from './services/analytics.js'

function SignInRequired({ title, next, ready, error }) {
  return <main id="main-content" className="shell interior">
    <div className="empty-state">
      <h1>{title}</h1>
      {!ready ? <p role="status">Checking your account…</p> : <>
        {error && <p className="account-error" role="alert">{error}</p>}
        <p>{title === 'Checkout' ? 'Sign in to select a delivery address and place your order.' : `Sign in to view your ${title.toLowerCase()}.`}</p>
        <div className="commerce-actions">
          <Link className="button button-primary" to={authPath('/login', next)}>Sign in</Link>
          <Link className="button button-secondary" to={authPath('/register', next)}>Create an account</Link>
        </div>
      </>}
    </div>
  </main>
}

// Navigation owns scrolling and page views. Query-only search and filter changes are kept on the same page.
function NavigationEffects({ salesforceTracking, signedIn }) {
  const { pathname, search, key } = useLocation()
  const params = new URLSearchParams(search)
  const section = params.get('section')
  const sectionVisit = section ? key : null
  const saved = params.get('saved')
  const mode = saved ?? params.get('collection')
  const productId = pathname.match(/^\/product\/([^/]+)$/i)?.[1]
  const product = products.find(({ id }) => id === productId)
  const pagePath = pathname.toLowerCase()
  const pageType = product ? 'productDetail' : pagePath === '/' ? 'home'
    : pagePath === '/about' ? 'about' : ['/account', '/login', '/register'].includes(pagePath) ? 'account'
    : pagePath === '/checkout' ? 'checkout'
    : pagePath === '/orders' ? 'orders' : orderRoute.test(pagePath) ? 'orderDetail'
    : pagePath === '/explore'
      ? (saved === 'wishlist' ? 'wishlist' : saved === 'bag' ? 'shoppingBag' : 'explore')
      : ''
  const pageQuery = pageType === 'wishlist' ? '?saved=wishlist'
    : pageType === 'shoppingBag' ? '?saved=bag'
    : pageType === 'explore' && params.get('collection') === 'everyday' ? '?collection=everyday'
    : ''
  const pageUrl = pageType && (signedIn || !['wishlist', 'shoppingBag', 'checkout', 'orders', 'orderDetail'].includes(pageType))
    ? new URL('#' + (product ? '/product/' + product.id : pageType === 'orderDetail' ? '/orders/detail' : pagePath) + pageQuery, window.location.origin + window.location.pathname).href
    : ''

  // Builder resolvers can read these after React commits each hash route.
  useLayoutEffect(() => {
    document.documentElement.dataset.sfPageType = pageType
    document.documentElement.dataset.sfPageUrl = pageUrl
    window.dispatchEvent(new Event('zenkart:route-committed'))
  }, [pageType, pageUrl, key])

  useEffect(() => {
    if (salesforceTracking) trackSalesforcePage({ url: pageUrl, type: pageType, product, visit: pathname })
  }, [salesforceTracking, pageType, pageUrl, product, pathname])

  useEffect(() => {
    if (section) document.getElementById(section)?.scrollIntoView()
    else window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, section, sectionVisit, mode])

  useEffect(() => {
    if (['/account', '/login', '/register'].includes(pathname)) return
    const page = analyticsPage()
    trackEvent('page_view', page)
  }, [pathname, mode])

  return null
}

export default function App() {
  const { pathname, search } = useLocation()
  const session = useSession()
  const signedIn = Boolean(session.account)
  const wishlist = useWishlist(signedIn)
  const shopping = useCart(signedIn)
  const bag = Object.keys(shopping.cart)
  const saved = new URLSearchParams(search).get('saved')
  const [consent, setConsent] = useState(hasAnalyticsConsent)
  const [showCookieBanner, setShowCookieBanner] = useState(() => !hasSavedCookiePreferences())
  const [salesforceDraft, setSalesforceDraft] = useState(getSalesforceConsent)
  const [salesforceTracking, setSalesforceTracking] = useState(() => getSalesforceConsent().tracking)
  const preferences = useRef(null)
  useEffect(() => subscribeSalesforceConsent((choice) => {
    setSalesforceTracking(choice.tracking)
    setSalesforceDraft(choice)
  }), [])
  function toggleWishlist(product) {
    if (!signedIn) navigate(authPath('/login', pathname))
    else wishlist.toggle(product)
  }
  // Keep the intent in this tab across the login/register route transition.
  const pendingBuy = useRef(null)
  async function buyNow(product) {
    if (!signedIn) {
      pendingBuy.current = product
      navigate(authPath('/login', pathname))
      return
    }
    // Preserve a quantity the customer already chose in the bag.
    if (shopping.cart[product.id] || await shopping.change(product, 1)) {
      if (window.location.hash.split('?')[0] === '#/product/' + product.id) navigate('/checkout')
    }
  }
  useEffect(() => {
    const item = pendingBuy.current
    if (!item || ['/login', '/register'].includes(pathname)) return
    if (pathname !== '/product/' + item.id || !signedIn || shopping.error) {
      pendingBuy.current = null
    } else if (shopping.loaded && !shopping.busy) {
      pendingBuy.current = null
      buyNow(item)
    }
  }, [pathname, signedIn, shopping.loaded, shopping.busy, shopping.error])

  function changeBag(product) {
    if (!signedIn) navigate(authPath('/login', pathname))
    else shopping.change(product, bag.includes(product.id) ? 0 : 1)
  }
  function savePreferences(analytics, salesforce) {
    const canShareProfile = session.account && salesforce.tracking && salesforce.profile && !getSalesforceConsent().profile
    setAnalyticsConsent(analytics)
    saveSalesforceChoice(salesforce)
    if (canShareProfile) {
      trackSalesforceProfile(session.account)
      trackSalesforceContactPointEmail(session.account)
    }
    setSalesforceTracking(salesforce.tracking)
    rememberCookiePreferences()
    setShowCookieBanner(false)
  }
  function openPreferences() {
    setConsent(hasAnalyticsConsent())
    setSalesforceDraft(getSalesforceConsent())
    preferences.current?.showModal()
  }

  const wishlistProps = { wishlist: wishlist.items, toggleWishlist }
  const productMatch = pathname.match(/^\/product\/([^/]+)$/i)
  const orderMatch = pathname.match(orderRoute)
  let page
  switch (pathname.toLowerCase()) {
    case '/': page = <Home tracking={salesforceTracking} {...wishlistProps} />; break
    case '/explore': page = saved === 'bag'
      ? <Cart shopping={shopping} /> : <Explore {...wishlistProps} bag={bag} />; break
    case '/about': page = <About />; break
    case '/login':
    case '/register':
    case '/account': page = <Account session={session} />; break
    case '/checkout': page = <Checkout shopping={shopping} session={session} />; break
    case '/orders': page = <Orders key="history" />; break
    default:
      page = productMatch
        ? <ProductDetails key={productMatch[1]} tracking={salesforceTracking} buyNow={buyNow} id={productMatch[1]} {...wishlistProps} bag={bag} toggleBag={changeBag} bagBusy={!session.ready || shopping.busy} bagError={shopping.error} />
        : orderMatch ? <Orders key={orderMatch[1]} id={orderMatch[1]} />
          : <main id="main-content" className="shell interior"><div className="empty-state"><h1>Page unavailable</h1><Link className="button button-primary" to="/">Back to Home</Link></div></main>
  }
  const gatePath = pathname.toLowerCase()
  const gateTitle = gatePath === '/checkout' ? 'Checkout'
    : gatePath === '/orders' || orderMatch ? 'Orders'
      : gatePath === '/explore' && saved === 'bag' ? 'Shopping Bag'
        : gatePath === '/explore' && saved === 'wishlist' ? 'Wishlist' : ''
  if (gateTitle && !signedIn) {
    page = <SignInRequired title={gateTitle} next={gatePath === '/explore' ? '/explore?saved=' + saved : pathname}
      ready={session.ready} error={session.error} />
  } else if (gateTitle === 'Wishlist' && wishlist.busy) {
    page = <main id="main-content" className="shell interior"><CardSkeletons /></main>
  }

  return (
    <>
      <a className="skip-link" href="#main-content" onClick={(event) => {
        event.preventDefault()
        const main = document.getElementById('main-content')
        main?.setAttribute('tabindex', '-1')
        main?.focus()
      }}>Skip to content</a>
      <NavigationEffects signedIn={signedIn} salesforceTracking={salesforceTracking} />
      <Header wishlistCount={wishlist.items.length} bagCount={bag.length} signedIn={signedIn} />
      {signedIn && wishlist.error && <p className="shell account-error" role="alert">{wishlist.error}</p>}
      {page}
      <Footer onPreferences={openPreferences} />
      {showCookieBanner && (
        <aside className="cookie-banner" aria-labelledby="cookie-title">
          <div>
            <h2 id="cookie-title">Your Privacy Matters</h2>
            <p>We use cookies and similar technologies to understand website activity and improve your shopping experience. You can choose whether to allow optional personalization tracking.</p>
            <p><strong>Accept All</strong> also allows ZenKart to share your account name, email, phone number, and saved delivery address with Salesforce when available.</p>
          </div>
          <div className="cookie-actions">
            <button id="consent-accept-all" className="button button-primary" type="button" onClick={() => savePreferences(true, { tracking: true, profile: true, contactDetails: true })}>Accept All</button>
            <button id="consent-reject-optional" className="button button-secondary" type="button" onClick={() => savePreferences(false, { tracking: false, profile: false })}>Reject Optional Cookies</button>
            <button id="consent-manage-preferences" className="button button-secondary" type="button" onClick={openPreferences}>Manage Preferences</button>
          </div>
        </aside>
      )}
      <dialog className="preferences" ref={preferences} aria-labelledby="preferences-title">
        <form method="dialog">
          <div className="dialog-heading"><h2 id="preferences-title">Cookie Settings</h2><button className="icon-button" aria-label="Close preferences"><X size={20} /></button></div>
          <p><strong>Essential Cookies · Always Active</strong><br />Keep basic features such as sign-in and saved shopping items working.</p>
          <label className="consent-choice"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} /> Analytics Cookies</label>
          <p>Help us understand how visitors use ZenKart through Google Analytics.</p>
          <label className="consent-choice"><input type="checkbox" checked={salesforceDraft.tracking} onChange={(event) => {
            const tracking = event.target.checked
            setSalesforceDraft((draft) => ({ tracking, profile: tracking && draft.profile, contactDetails: tracking && draft.contactDetails }))
          }} /> Personalization Cookies</label>
          <p>Allow Salesforce to use browsing and shopping activity for personalization.</p>
          {salesforceDraft.tracking && (
            <label className="consent-choice"><input type="checkbox" checked={salesforceDraft.profile} onChange={(event) => {
              const profile = event.target.checked
              setSalesforceDraft((draft) => ({ ...draft, profile, contactDetails: profile && draft.contactDetails }))
            }} /> Share my account name and email with Salesforce</label>
          )}
          {salesforceDraft.profile && (
            <label className="consent-choice"><input type="checkbox" checked={salesforceDraft.contactDetails} onChange={(event) => {
              const contactDetails = event.target.checked
              setSalesforceDraft((draft) => ({ ...draft, contactDetails }))
            }} /> Share my phone number and saved delivery address with Salesforce</label>
          )}
          <button id="consent-save-preferences" className="button button-primary" onClick={() => savePreferences(consent, salesforceDraft)}>Save preferences</button>
        </form>
      </dialog>
    </>
  )
}
