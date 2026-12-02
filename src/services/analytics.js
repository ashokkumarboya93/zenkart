import { products } from '../data/products.js'

// Set VITE_GA_MEASUREMENT_ID in .env.local and restart Vite to configure GA4.
const measurementId = import.meta.env.VITE_GA_MEASUREMENT_ID?.trim()
export const analyticsConfigured = /^G-[A-Z0-9]+$/.test(measurementId ?? '')
const consentKey = 'zenkart-analytics-consent'
const analyticsWindow = window

let sessionConsent

export function hasAnalyticsConsent() {
  if (sessionConsent !== undefined) return sessionConsent
  try { return localStorage.getItem(consentKey) === 'granted' } catch { return false }
}

export function analyticsPage() {
  const path = window.location.hash.slice(1).split('?')[0] || '/'
  const knownPath = ['/', '/explore', '/about'].includes(path)
    || products.some(({ id }) => path === '/product/' + id)
  const pagePath = knownPath ? path : '/unavailable'
  return {
    page_path: pagePath,
    page_location: window.location.origin + window.location.pathname + '#' + pagePath,
  }
}

function initializeAnalytics() {
  if (!analyticsConfigured || !hasAnalyticsConsent() || analyticsWindow.gtag) return
  analyticsWindow.dataLayer = analyticsWindow.dataLayer ?? []
  analyticsWindow.gtag = function () {
    analyticsWindow.dataLayer?.push(arguments)
  }
  analyticsWindow.gtag('js', new Date())
  analyticsWindow.gtag('config', measurementId, {
    send_page_view: false,
    ...analyticsPage(),
    page_referrer: '',
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  })
  const script = document.createElement('script')
  script.async = true
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(measurementId)
  document.head.append(script)
}

export function setAnalyticsConsent(allowed) {
  sessionConsent = allowed
  try { localStorage.setItem(consentKey, allowed ? 'granted' : 'denied') } catch { /* Remember the choice for this visit. */ }
  if (!analyticsConfigured) return
  const settings = window
  settings['ga-disable-' + measurementId] = !allowed
  if (allowed) initializeAnalytics()
  else analyticsWindow.gtag?.('consent', 'update', { analytics_storage: 'denied' })
  if (allowed) analyticsWindow.gtag?.('consent', 'update', { analytics_storage: 'granted' })
}

export function trackEvent(event, parameters = {}) {
  if (!analyticsConfigured || !hasAnalyticsConsent()) return
  initializeAnalytics()
  analyticsWindow.gtag?.('event', event, { ...analyticsPage(), ...parameters })
}

export function analyticsItem(product) {
  return { item_id: product.id, item_name: product.name, item_category: product.category, price: product.price }
}

export function productParameters(product) {
  return {
    product_id: product.id,
    product_name: product.name,
    category: product.category,
    price: product.price,
    currency: 'INR',
    retailer: product.retailer,
    items: [analyticsItem(product)],
  }
}
