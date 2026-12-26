import { products, salesforceProduct } from '../data/products.js'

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
  const pagePath = knownPath || path === '/checkout' ? path : /^\/orders(?:\/|$)/.test(path) ? '/orders' : '/unavailable'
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

/* Salesforce Website Connector. GA4 above uses its own consent and event payloads. */
const salesforceConsentKey = 'zenkart-salesforce-consent'
const cookieDecisionKey = 'zenkart-cookie-preferences-saved-at'

export function hasSavedCookiePreferences() {
  try {
    return Boolean(localStorage.getItem(cookieDecisionKey)
      || (localStorage.getItem(consentKey) && localStorage.getItem(salesforceConsentKey)))
  } catch { return false }
}

export function rememberCookiePreferences() {
  try { localStorage.setItem(cookieDecisionKey, new Date().toISOString()) } catch { /* The current tab still keeps its choices. */ }
}
let savedSalesforceConsent = readSalesforceConsent()
let consentRevision = 0
let sdkWait
let sdkInitialization
let activeSdk
let lastPageKey

function readSalesforceConsent() {
  try {
    const stored = localStorage.getItem(salesforceConsentKey)
    if (stored) {
      const { tracking, profile, contactDetails } = JSON.parse(stored)
      const allowProfile = tracking === true && profile === true
      return { tracking: tracking === true, profile: allowProfile, contactDetails: allowProfile && contactDetails === true }
    }
  } catch { /* Treat missing or invalid consent as opted out. */ }
  return { tracking: false, profile: false, contactDetails: false }
}

export const getSalesforceConsent = () => savedSalesforceConsent

function sdkConsent(sdk, tracking) {
  return [{
    provider: 'ZenKart',
    purpose: sdk.ConsentPurpose?.Tracking ?? 'Tracking',
    status: tracking ? (sdk.ConsentStatus?.OptIn ?? 'Opt In') : (sdk.ConsentStatus?.OptOut ?? 'Opt Out'),
  }]
}

// The CDN upload may arrive before or after initialization. Publish readiness only.
function publishTrackingState() {
  window.__zenkartTrackingReady = Boolean(activeSdk && getSalesforceConsent().tracking)
  window.dispatchEvent(new Event('zenkart:tracking-changed'))
}

function applySalesforceConsent({ tracking, profile, contactDetails }) {
  const previous = getSalesforceConsent()
  const allowProfile = tracking && profile
  savedSalesforceConsent = { tracking, profile: allowProfile, contactDetails: Boolean(allowProfile && contactDetails) }
  if (previous.tracking !== tracking || previous.profile !== allowProfile
    || previous.contactDetails !== savedSalesforceConsent.contactDetails) consentRevision += 1
  if (previous.tracking === tracking) return
  if (!tracking) lastPageKey = undefined
  if (activeSdk) {
    try { activeSdk.updateConsents(sdkConsent(activeSdk, tracking)) } catch { /* Website events stay gated locally. */ }
    publishTrackingState()
  }
}

export function setSalesforceConsent(choice) {
  applySalesforceConsent(choice)
  try { localStorage.setItem(salesforceConsentKey, JSON.stringify(savedSalesforceConsent)) } catch { /* Retain the choice in memory. */ }
}

// Called only for an explicit banner or footer decision. Native transitions already
// produce a consentLog. A repeated choice needs its own acknowledgement.
export async function saveSalesforceChoice(choice) {
  const previous = getSalesforceConsent().tracking
  const initialized = Boolean(activeSdk)
  setSalesforceConsent(choice)
  const sdk = await getReadySalesforceSdk(true)
  if (!sdk || getSalesforceConsent().tracking !== choice.tracking) return
  if (choice.tracking && initialized && previous === choice.tracking) {
    const [consent] = sdkConsent(sdk, choice.tracking)
    try {
      await sdk.sendEvent({ interaction: { name: 'Tracking preference saved', eventType: 'consentLog', ...consent } })
    } catch { /* The preference remains saved locally. */ }
  }
}

export function subscribeSalesforceConsent(onChange) {
  function sync(event) {
    if (event.key !== salesforceConsentKey && event.key !== null) return
    applySalesforceConsent(readSalesforceConsent())
    onChange(getSalesforceConsent())
  }
  window.addEventListener('storage', sync)
  return () => window.removeEventListener('storage', sync)
}

function findSalesforceSdk() {
  try {
    const sdk = window.getSalesforceInteractions?.() ?? window.SalesforceInteractions
    if (sdk?.init && sdk?.sendEvent && sdk?.updateConsents) return sdk
  } catch { /* A partially loaded beacon may not have an active instance yet. */ }
}

// Installed before init so even SDK-generated metadata uses a redacted order URL.
function filterSalesforceSend(event) {
  const { actionEvent, events = [] } = event.detail || {}
  if (actionEvent?.pageView === true && !actionEvent.interaction) event.preventDefault()
  const consent = getSalesforceConsent()
  for (const row of events) {
    // Preserve SDK consent metadata, including opt-out, while dropping queued optional sends.
    if ((!consent.tracking && !['MetadataUpdate', 'consentLog'].includes(row.eventType))
      || (!consent.profile && ['zenkartProfile', 'contactPointEmail'].includes(row.eventType))
      || (!consent.contactDetails && ['contactPointPhone', 'contactPointAddress'].includes(row.eventType))) {
      event.preventDefault()
    }
    if (actionEvent?.interaction?.cartId && ['cart','cartItem','order'].includes(row.eventType)) {
      row.cartId = actionEvent.interaction.cartId
    }
    if (row.eventType === 'consentLog') {
      if (row.status === 'opt-in') row.status = 'Opt In'
      if (row.status === 'opt-out') row.status = 'Opt Out'
      // Keep explicit acknowledgements within the connector consentLog schema.
      for (const key of Object.keys(row)) {
        if (!['eventType','category','status','purpose','provider','deviceId','sessionId','eventId','dateTime'].includes(key)) delete row[key]
      }
    }
    if (row.eventType === 'identity' && String(row.isAnonymous) === '0') {
      if (!consent.profile) event.preventDefault()
      if (!consent.contactDetails) delete row.phoneNumber
    }
    // The current Beacon generates numeric 1 for the connector's Text field.
    if (row.eventType === 'identity' && typeof row.isAnonymous === 'number') row.isAnonymous = String(row.isAnonymous)
    for (const key of ['sourceUrl', 'sourceUrlReferrer']) {
      if (typeof row[key] !== 'string') continue
      row[key] = row[key]
        .replace(/#\/orders\/[^?#/]+.*$/i, '#/orders/detail')
        .replace(/(#\/(?:login|register|account)\/?)\?.*$/i, '$1')
    }
  }
}

async function getReadySalesforceSdk(consentOnly = false) {
  if (!consentOnly && !getSalesforceConsent().tracking) return null

  // The only beacon lives in index.html. An async CDN snippet may finish after React.
  const sdk = findSalesforceSdk() ?? await (sdkWait ??= (async () => {
    for (let attempt = 0; attempt < 80 && (consentOnly || getSalesforceConsent().tracking); attempt++) {
      await new Promise((resolve) => window.setTimeout(resolve, 100))
      const available = findSalesforceSdk()
      if (available) return available
    }
    sdkWait = undefined
    return null
  })())
  if (!sdk || (!consentOnly && !getSalesforceConsent().tracking)) return null

  return sdkInitialization ??= (async () => {
    const revision = consentRevision
    const before = sdk.DataCloud?.CustomEvents?.OnBeforeEventSend
    try {
      if (before) document.addEventListener(before, filterSalesforceSend)
      await sdk.init({ consents: sdkConsent(sdk, getSalesforceConsent().tracking) })
      if (revision !== consentRevision || !getSalesforceConsent().tracking) {
        sdk.updateConsents(sdkConsent(sdk, getSalesforceConsent().tracking))
      }
      activeSdk = sdk
      publishTrackingState()
      return sdk
    } catch {
      if (before) document.removeEventListener(before, filterSalesforceSend)
      // Defer clearing the cache until after assignment, even if init throws synchronously.
      queueMicrotask(() => { sdkInitialization = undefined })
      return null
    }
  })()
}

async function withSalesforce(action, includeProfile = false) {
  const { tracking, profile } = getSalesforceConsent()
  if (!tracking || (includeProfile && !profile)) return
  const revision = consentRevision
  const sdk = await getReadySalesforceSdk()
  const latest = getSalesforceConsent()
  if (!sdk || revision !== consentRevision || !latest.tracking || (includeProfile && !latest.profile)) return
  try { await action(sdk) } catch { /* Telemetry failures never interfere with shopping or sign-in. */ }
}

function customInteraction(name, fields = {}) {
  return { interaction: { name, eventType: 'zenkartInteraction', ...fields } }
}

export function trackSalesforcePage({ url, type, product, visit = url }) {
  if (!url) {
    lastPageKey = undefined
    return
  }
  return withSalesforce(async (sdk) => {
    const pageKey = JSON.stringify([url, visit])
    if (lastPageKey === pageKey || document.documentElement.dataset.sfPageUrl !== url) return
    lastPageKey = pageKey

    // Invoke both sends on this route. A slow network request must not postpone its product event.
    const context = { pageType: type, pageUrl: url }
    const events = [sdk.sendEvent(customInteraction('Page View', context))]
    const pageEvent = { home: 'Home Page View', explore: 'Product Listing View', shoppingBag: 'View Bag' }[type]
    if (pageEvent) events.push(sdk.sendEvent(customInteraction(pageEvent, context)))
    if (product) {
      const { productId, productName, productCategory, price, currency, productUrl } = salesforceProduct(product)
      events.push(sdk.sendEvent({ interaction: {
        name: sdk.CatalogObjectInteractionName?.ViewCatalogObject ?? 'View Catalog Object',
        catalogObject: { type: 'Product', id: productId, attributes: {
          name: productName, category: productCategory, price, currency, url: productUrl,
        } },
      } }))
    }
    await Promise.all(events)
  })
}

export function trackSalesforceAction(name, fields) {
  const { sfPageType: pageType, sfPageUrl: pageUrl } = document.documentElement.dataset
  return withSalesforce((sdk) => sdk.sendEvent(customInteraction(name, { pageType, pageUrl, ...fields })))
}

export function trackSalesforceBag(product, added, quantity = 1, cartId) {
  return withSalesforce((sdk) => sdk.sendEvent({ interaction: {
    cartId,
    name: added
      ? (sdk.CartInteractionName?.AddToCart ?? 'Add To Cart')
      : (sdk.CartInteractionName?.RemoveFromCart ?? 'Remove From Cart'),
    lineItem: { catalogObjectType: 'Product', catalogObjectId: product.id, quantity, price: product.price, currency: 'INR' },
  } }))
}

export function trackCartSnapshot(cartId, lineItems) {
  return withSalesforce(sdk => sdk.sendEvent({ interaction: {
    name: sdk.CartInteractionName?.ReplaceCart ?? 'Replace Cart', cartId, lineItems,
  } }))
}

export function trackOrderStatus(order, status) {
  if (!order?.id || !status) return
  const name = { cancelled: 'Order Cancelled', delivered: 'Order Delivered' }[status.toLowerCase()] ?? 'Order Status Updated'
  return trackSalesforceAction(name, {orderId: order.id, orderStatus: status})
}

export async function trackChannelChoices(current, previous = {}) {
  for (const [key, purpose] of [['optInEmail','ZenKart Email Subscription'], ['optInWhatsApp','ZenKart WhatsApp Subscription']]) {
    if (typeof current[key] !== 'boolean' || current[key] === previous[key]) continue
    await withSalesforce(sdk => sdk.sendEvent({interaction: {
      eventType: 'consentLog', name: 'Channel preference saved', provider: 'ZenKart',
      purpose, status: current[key] ? 'Opt In' : 'Opt Out',
    }}))
  }
}

export function trackSalesforceOrder(order, cartId) {
  const currency = "INR"
  return withSalesforce((sdk) => sdk.sendEvent({
    interaction: {
      cartId,
      name: sdk.OrderInteractionName?.Purchase ?? "Purchase",
      order: {
        id: order.id,
        totalValue: order.total,
        currency,
        lineItems: order.items.map(({ productId, price, quantity }) => ({
          catalogObjectId: productId,
          catalogObjectType: "Product",
          price,
          quantity,
          currency,
        })),
      },
    },
  }))
}

function trackSalesforceContactPoint(eventType, attributes) {
  if (!getSalesforceConsent().contactDetails) return
  return withSalesforce((sdk) => sdk.sendEvent({ user: { attributes: { eventType, ...attributes } } }), true)
}

export function trackSalesforceContactPointPhone(account) {
  const phoneNumber = account?.phone?.trim()
  if (phoneNumber) return trackSalesforceContactPoint("contactPointPhone", { phoneNumber })
}

export function trackSalesforceContactPointAddress(address) {
  const { street: addressLine1, city, region: stateProvince, postalCode, country } = address
  if ([addressLine1, city, stateProvince, postalCode, country].every(Boolean)) {
    return trackSalesforceContactPoint("contactPointAddress", { addressLine1, city, stateProvince, postalCode, country })
  }
}

export function trackSalesforceProfile(account) {
  if (!account?.name || !account.email) return

  return withSalesforce(async (sdk) => {
    const customer = account.customerId ? { customerId: account.customerId } : {}
    const identity = { ...customer, eventType: 'identity', firstName: account.firstName, lastName: account.lastName,
      email: account.email, isAnonymous: '0' }
    if (getSalesforceConsent().contactDetails && account.phone) identity.phoneNumber = account.phone
    // The Beacon assigns category, deviceId, sessionId, eventId and dateTime per row.
    await Promise.all([sdk.sendEvent({ user: { attributes: identity } }), sdk.sendEvent({
      user: {
        attributes: {
          ...customer,
          eventType: 'zenkartProfile',
          fullName: account.name,
          email: account.email,
        },
      },
    })])
  }, true)
}

export function trackSalesforceContactPointEmail(account) {
  if (!account?.email) return

  return withSalesforce(async (sdk) => {
    await sdk.sendEvent({
      user: { attributes: { eventType: 'contactPointEmail', email: account.email } },
    })
  }, true)
}

// Configure actual point API names separately from DOM zone names.
const points = {
  home_hero_banner: import.meta.env.VITE_SF_HERO_POINT,
  home_featured_products: import.meta.env.VITE_SF_FEATURED_POINT,
  pdp_related_products: import.meta.env.VITE_SF_RELATED_POINT,
}
const pending = new Map()

export async function fetchSalesforceDecisions(zoneNames, anchorProduct) {
  const zones = Object.keys(points).filter(zone => zoneNames.includes(zone) && points[zone]?.trim())
  if (!zones.length || !getSalesforceConsent().tracking) return null
  const revision = consentRevision
  const url = document.documentElement.dataset.sfPageUrl
  const context = zones.includes('pdp_related_products') && anchorProduct
    ? { anchorId: anchorProduct.id, Category: anchorProduct.category }
    : undefined
  const key = JSON.stringify([revision, url, zones, context])
  if (pending.has(key)) return pending.get(key)

  let expired = false
  let timer
  const valid = () => !expired && revision === consentRevision && getSalesforceConsent().tracking
    && url === document.documentElement.dataset.sfPageUrl
  async function request() {
    const sdk = await getReadySalesforceSdk()
    if (!valid() || typeof sdk?.Personalization?.fetch !== 'function') return null
    const names = [...new Set(zones.map(zone => points[zone].trim()))]
    const response = await sdk.Personalization.fetch(names, context)
    if (!valid() || !Array.isArray(response?.personalizations)) return null
    const result = {}
    for (const zone of zones) {
      const entry = response.personalizations.find(item => item?.personalizationPointName === points[zone].trim())
      if (!entry) continue
      const rows = Array.isArray(entry.data) ? entry.data : []
      if (zone === 'home_hero_banner') {
        result[zone] = { ...rows[0], ...rows[0]?.attributes, ...entry.attributes }
      } else {
        result[zone] = rows.map(row => {
          const item = row?.GoodsProduct ?? row
          return item?.GoodsProductId ?? item?.ssot__Id__c ?? item?.productId ?? item?.id
        }).filter(id => typeof id === 'string' && id.length > 0)
      }
    }
    return Object.keys(result).length ? result : null
  }
  const timeout = new Promise(resolve => { timer = setTimeout(() => resolve(null), 3500) })
  const task = Promise.race([request(), timeout]).catch(() => null).finally(() => {
    expired = true
    clearTimeout(timer)
    pending.delete(key)
  })
  pending.set(key, task)
  return task
}
