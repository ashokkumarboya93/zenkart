import { getSalesforceConsent } from './services/analytics.js'

const root = document.documentElement
const pageTypes = ['home', 'explore', 'productDetail', 'wishlist', 'shoppingBag', 'account', 'about']
const zones = {
  home: [
    { name: 'home_hero_banner', selector: '#home-hero-banner' },
    { name: 'home_featured_products', selector: '#home-featured-products' },
  ],
  productDetail: [
    { name: 'pdp_related_products', selector: '#pdp-related-products' },
  ],
}

function registerSitemap() {
  if (!window.__ZENKART_SI_READY__ || window.__ZENKART_SITEMAP_REGISTERED__) return
  let stopImplicitPageViews = () => {}
  try {
    const sdk = window.getSalesforceInteractions?.()
    if (!sdk?.initSitemap) return
    // Leave an already-running connector-managed Sitemap in charge of its own rules.
    const existing = sdk.getSitemapConfig?.()
    if (existing?.pageTypes?.length || existing?.pageTypeDefault) return

    // Data 360 can emit a bare page view even for a Sitemap with no interaction.
    // The application already sends one explicit Page View for this route.
    const beforeSend = sdk.DataCloud?.CustomEvents?.OnBeforeEventSend
    if (beforeSend) {
      const suppressImplicitPageView = (event) => {
        const action = event.detail?.actionEvent
        if (action?.pageView === true && !action.interaction) event.preventDefault()
      }
      document.addEventListener(beforeSend, suppressImplicitPageView)
      stopImplicitPageViews = () => document.removeEventListener(beforeSend, suppressImplicitPageView)
    }
    window.__ZENKART_SITEMAP_REGISTERED__ = true
    Promise.resolve(sdk.initSitemap({
      global: { listeners: [] },
      pageTypes: pageTypes.map((name) => ({
        name,
        isMatch: () => root.dataset.sfPageType === name,
        ...(zones[name] && { contentZones: zones[name] }),
      })),
    })).then(() => {
      let lastUrl = root.dataset.sfPageUrl
      // React sets the canonical hash route after rendering. Filters and sort
      // changes retain that URL, so they do not retrigger Sitemap matching.
      new MutationObserver(() => {
        const url = root.dataset.sfPageUrl
        if (url === lastUrl) return
        lastUrl = url
        if (url && getSalesforceConsent().tracking) {
          Promise.resolve().then(() => sdk.reinit?.()).catch(() => {})
        }
      }).observe(root, { attributes: true, attributeFilter: ['data-sf-page-url'] })
    }).catch(() => {
      stopImplicitPageViews()
      window.__ZENKART_SITEMAP_REGISTERED__ = false
    })
  } catch {
    stopImplicitPageViews()
    window.__ZENKART_SITEMAP_REGISTERED__ = false
  }
}

window.addEventListener('zenkart:sf-sdk-ready', registerSitemap)
registerSitemap()
