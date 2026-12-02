import { products, type Product } from '../data/products'

// Set VITE_GA_MEASUREMENT_ID in .env.local and restart Vite to configure GA4.
const measurementId = import.meta.env.VITE_GA_MEASUREMENT_ID?.trim()
export const analyticsConfigured = /^G-[A-Z0-9]+$/.test(measurementId ?? '')
const consentKey = 'zenkart-analytics-consent'
const analyticsWindow = window as Window & {
  dataLayer?: unknown[]
  gtag?: (...args: unknown[]) => void
}

let sessionConsent: boolean | undefined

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
  analyticsWindow.gtag = function (..._args: unknown[]) {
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

export function setAnalyticsConsent(allowed: boolean) {
  sessionConsent = allowed
  try { localStorage.setItem(consentKey, allowed ? 'granted' : 'denied') } catch { /* Remember the choice for this visit. */ }
  if (!analyticsConfigured) return
  const settings = window as unknown as Record<string, unknown>
  settings['ga-disable-' + measurementId] = !allowed
  if (allowed) initializeAnalytics()
  else analyticsWindow.gtag?.('consent', 'update', { analytics_storage: 'denied' })
  if (allowed) analyticsWindow.gtag?.('consent', 'update', { analytics_storage: 'granted' })
}

export type EventParameters = Record<string, string | number | Record<string, string | number>[]>

type AnalyticsEvent = 'page_view' | 'view_item_list' | 'select_item' | 'view_item' |
  'search' | 'select_category' | 'add_to_wishlist' | 'affiliate_click'

export function trackEvent(event: AnalyticsEvent, parameters: EventParameters = {}) {
  if (!analyticsConfigured || !hasAnalyticsConsent()) return
  initializeAnalytics()
  analyticsWindow.gtag?.('event', event, { ...analyticsPage(), ...parameters })
}

export function analyticsItem(product: Product) {
  return { item_id: product.id, item_name: product.name, item_category: product.category, price: product.price }
}

export function productParameters(product: Product): EventParameters {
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
