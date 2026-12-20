import { products } from './data/products.js'

const ids = new Set(products.map(product => product.id))
export const orderRoute = /^\/orders\/([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i

export function matchPage(hash) {
  const fragment = hash.slice(1)
  const path = fragment.split('?')[0].replace(/\/+$/, '') || '/'
  const saved = new URLSearchParams(fragment.includes('?') ? fragment.slice(fragment.indexOf('?') + 1) : '').get('saved')
  switch (path.toLowerCase()) {
    case '/': return 'Home Page'
    case '/explore': return saved === 'wishlist' ? 'Wishlist' : saved === 'bag' ? 'Shopping Bag' : 'Explore'
    case '/account': case '/login': case '/register': return 'Account'
    case '/about': return 'About'
    case '/checkout': return 'Checkout'
    case '/orders': return 'Orders'
  }
  if (orderRoute.test(path)) return 'Orders'
  if (ids.has(path.match(/^\/product\/([^/]+)$/i)?.[1])) return 'Product Detail'
  return null
}

const zones = {
  'Home Page': [
    { name: 'home_hero_banner', selector: '#home-hero-banner' },
    { name: 'home_featured_products', selector: '#home-featured-products' },
  ],
  'Product Detail': [{ name: 'pdp_related_products', selector: '#pdp-related-products' }],
}

const config = {
  global: { listeners: [] },
  pageTypes: ['Home Page', 'Wishlist', 'Shopping Bag', 'Product Detail', 'Explore', 'Account', 'About', 'Checkout', 'Orders']
    .map(name => ({
      name, isMatch: () => matchPage(window.location.hash) === name,
      ...(zones[name] && { contentZones: zones[name] }),
    })),
}

// The published Beacon also contains the former ready-event and hash listeners.
// Use a module-owned lifecycle so those listeners stay dormant.
let owner
let pending
let retry
let enabled = false
let lastHash
let failed = false
let generation = 0

export function stopSitemap() {
  enabled = false
  clearTimeout(retry)
  lastHash = undefined
  window.removeEventListener('hashchange', navigate)
}

function navigate() {
  if (enabled) startSitemap(owner)
}

export function startSitemap(sdk, allowRetry = true) {
  if (!sdk) return
  enabled = true
  if (owner !== sdk) {
    owner = sdk
    window.__ZENKART_MAP_ACTIVE__ = false
    lastHash = undefined
    pending = null
    failed = false
    generation++
  }
  if (pending) return pending
  clearTimeout(retry)
  const hash = window.location.hash
  const version = generation
  let registering = false
  pending = Promise.resolve().then(async () => {
    if (!enabled || version !== generation) return
    const existing = sdk.getSitemapConfig?.()
    const current = existing ? existing.pageTypes === config.pageTypes : window.__ZENKART_MAP_ACTIVE__
    if (failed || !current) {
      registering = true
      window.__ZENKART_MAP_ACTIVE__ = false
      if (await sdk.initSitemap(config) === false) throw Error('Registration declined')
      if (version !== generation) return
      console.info('[ZenKart] Sitemap registered')
    } else if (lastHash !== hash) {
      await sdk.reinit()
    }
    if (version !== generation) return
    failed = false
    window.__ZENKART_MAP_ACTIVE__ = true
    if (enabled) {
      lastHash = hash
      window.addEventListener('hashchange', navigate)
    }
  }).catch(() => {
    if (version !== generation) return
    failed = registering
    window.__ZENKART_MAP_ACTIVE__ = false
    window.removeEventListener('hashchange', navigate)
    console.warn('[ZenKart] Sitemap unavailable')
    if (enabled && allowRetry) retry = setTimeout(() => startSitemap(sdk, false), 1000)
  }).finally(() => {
    if (version !== generation) return
    pending = null
    if (enabled && hash !== window.location.hash) navigate()
  })
  return pending
}
