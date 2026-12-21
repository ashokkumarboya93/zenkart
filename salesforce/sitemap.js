// Upload this complete classic script to the Website Connection. The app owns SDK init.
(function () {
  'use strict'
  if (window.__zenkartManagedMap) {
    window.__zenkartManagedMap.resume?.()
    return
  }

  function product() {
    return document.querySelector('main.product-detail[data-sf-product-id]')?.dataset
  }

  // Enrich existing events only. A delayed event must never take another product's data.
  function resolveEvent(event) {
    const interaction = event.interaction
    if (interaction?.eventType === 'zenkartInteraction') {
      const page = document.documentElement.dataset
      interaction.pageType ??= page.sfPageType
      interaction.pageUrl ??= page.sfPageUrl
    }
    const item = interaction?.catalogObject
    const data = item && product()
    if (data && item.type === 'Product' && item.id === data.sfProductId) {
      const attributes = item.attributes ??= {}
      attributes.name ??= data.sfProductName
      attributes.category ??= data.sfProductCategory
      attributes.currency ??= data.sfCurrency
      attributes.url ??= data.sfProductUrl
      if (data.sfPrice && Number.isFinite(Number(data.sfPrice))) attributes.price ??= Number(data.sfPrice)
    }
    return event
  }

  const orderRoute = /^\/orders\/([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i

  function matchPage(hash) {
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
    const id = path.match(/^\/product\/([^/]+)$/i)?.[1]
    if (id && product()?.sfProductId === id) return 'Product Detail'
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
    global: { listeners: [], onActionEvent: resolveEvent },
    pageTypes: ['Home Page', 'Wishlist', 'Shopping Bag', 'Product Detail', 'Explore', 'Account', 'About', 'Checkout', 'Orders']
      .map(name => ({
        name, isMatch: () => matchPage(window.location.hash) === name,
        ...(zones[name] && { contentZones: zones[name] }),
      })),
  }

  let registered = false
  let running = false
  let lastHash
  let retry
  let committedHash = window.location.hash
  let revision = 0

  async function sync(allowRetry = true) {
    if (!window.__zenkartTrackingReady) {
      clearTimeout(retry)
      revision++
      lastHash = undefined
      return
    }
    const hash = committedHash
    const version = revision
    if (running || lastHash === hash || window.location.hash !== hash) return
    clearTimeout(retry)
    running = true
    try {
      const sdk = window.getSalesforceInteractions?.() ?? window.SalesforceInteractions
      if (!registered) {
        if (await sdk.initSitemap(config) === false) throw Error('Sitemap rejected')
        registered = true
      } else {
        await sdk.reinit()
      }
      if (version === revision && window.__zenkartTrackingReady) lastHash = hash
    } catch {
      console.warn('[ZenKart] Managed sitemap unavailable')
      if (allowRetry && window.__zenkartTrackingReady) retry = setTimeout(() => sync(false), 1000)
    } finally {
      running = false
      if (committedHash !== hash || version !== revision) sync()
    }
  }

  // The router already listens to hashchange. Wait for the new DOM to be committed.
  window.__zenkartManagedMap = { resume: () => sync() }
  window.addEventListener('zenkart:route-committed', () => {
    committedHash = window.location.hash
    sync()
  })
  window.addEventListener('zenkart:tracking-changed', () => sync())
  sync()
})()
