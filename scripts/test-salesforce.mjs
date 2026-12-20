import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { build } from 'esbuild'
import { matchPage, startSitemap, stopSitemap } from '../src/sitemap.js'
import { products } from '../src/data/products.js'

const order = '#/orders/' + crypto.randomUUID()
for (const [hash, expected] of [
  ['', 'Home Page'], ['#/?section=trending', 'Home Page'], ['#/explore?saved=wishlist', 'Wishlist'],
  ['#/Explore/?saved=bag', 'Shopping Bag'], ['#/explore?category=Watches', 'Explore'],
  ['#/LOGIN', 'Account'], ['#/register', 'Account'], ['#/account/', 'Account'], ['#/about', 'About'],
  ['#/checkout?test=1', 'Checkout'], ['#/orders', 'Orders'], [order, 'Orders'],
  ['#/orders/' + '-'.repeat(36), null], ['#/product/AIRPODS', null], ['#/product/missing', null],
  ['#/about-other', null], ['#/explore-more', null], ['#/product/airpods/extra', null],
]) assert.equal(matchPage(hash), expected, hash)
for (const p of products) assert.equal(matchPage('#/Product/' + p.id + '/?ref=test'), 'Product Detail')

const { records } = JSON.parse(await readFile('web-connector-schema.json'))
assert.equal(records.length, 13)
assert.equal(new Set(records.map(r => r.developerName)).size, 13)
for (const r of records) {
  const fields = r.externalDataTranFields
  assert.equal(new Set(fields.map(f => f.developerName)).size, fields.length)
  assert(fields.every(f => f.masterLabel && f.developerName && typeof f.isDataRequired === 'boolean'
    && ['Text','Number','DateTime'].includes(f.dataType)))
  const keys = fields.filter(f => f.primaryIndexOrder)
  assert.equal(keys.length, 1)
  assert(keys[0].isDataRequired && keys[0].primaryIndexOrder === 1)
  assert.equal(keys[0].developerName, r.category === 'Profile' ? 'deviceId' : 'eventId')
  if (['orderItem','cartItem'].includes(r.developerName)) {
    assert(fields.some(f => f.developerName === r.developerName.replace('Item','EventId') && f.isDataRequired))
    assert(fields.some(f => f.developerName === 'interactionName' && f.dataType === 'Text'))
  }
}

globalThis.window = Object.assign(new EventTarget(), { location: { hash: '#/', origin: 'https://example.test', pathname: '/' } })
globalThis.document = Object.assign(new EventTarget(), { documentElement: { dataset: { sfPageUrl: 'home' } } })
let attempts = 0, reinit = 0, config = {pageTypes:[{name:'Old'}]}, finish
const sdk = {
  getSitemapConfig: () => config,
  initSitemap(next) {
    attempts++
    if (attempts === 1) return Promise.reject(Error('Expected failure'))
    config = next
    return new Promise(resolve => { finish = resolve })
  },
  reinit() { reinit++ },
}
await startSitemap(sdk)
assert.equal(window.__ZENKART_MAP_ACTIVE__, false)
const registration = startSitemap(sdk)
assert.equal(registration, startSitemap(sdk))
await Promise.resolve()
assert.equal(window.__ZENKART_MAP_ACTIVE__, false)
finish(true)
await registration
await startSitemap(sdk)
assert.equal(attempts, 2)
assert.equal(config.pageTypes.length, 9)
assert.deepEqual(config.pageTypes.flatMap(p => p.contentZones || []).map(z=>z.selector),
  ['#home-hero-banner','#home-featured-products','#pdp-related-products'])
window.location.hash = '#/explore'
window.dispatchEvent(new Event('hashchange'))
await startSitemap(sdk)
assert.equal(reinit, 1)
stopSitemap()
window.location.hash = '#/'
window.dispatchEvent(new Event('hashchange'))
await Promise.resolve()
assert.equal(reinit, 1)

// Bundle with test-only point names. No network, credentials or external test runner.
const bundle = await build({entryPoints:['src/services/analytics.js'], bundle:true, write:false, format:'esm',
  define:{'import.meta.env':JSON.stringify({VITE_SF_HERO_POINT:'hero', VITE_SF_FEATURED_POINT:'grid'})}})
const api = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
let starts = 0, requests = 0, respond
const sends = []
window.SalesforceInteractions = {
  init() { if (++starts === 1) throw Error('Expected failure') },
  initSitemap: () => true, updateConsents() {}, sendEvent(e) { sends.push(e) },
  DataCloud: {CustomEvents:{OnBeforeEventSend:'test-before'}},
  Personalization: {fetch() { requests++; return new Promise(resolve => {respond = resolve}) }},
}
const page = {url:'home', type:'home'}
const zones = ['home_hero_banner','home_featured_products']
api.setSalesforceConsent({tracking:false})
await api.trackSalesforcePage(page)
assert.equal(await api.fetchSalesforceDecisions(zones), null)
assert.equal(starts, 0)
api.setSalesforceConsent({tracking:true})
await api.trackSalesforcePage(page)
await Promise.all([api.trackSalesforcePage(page), api.trackSalesforcePage(page)])
assert.equal(starts, 2)
assert.deepEqual(sends.map(e => e.interaction.name), ['Page View','Home Page View'])
const implicit = new CustomEvent('test-before',{cancelable:true,detail:{actionEvent:{pageView:true}}})
assert.equal(document.dispatchEvent(implicit), false)
const user = {name:'Test',email:'test@example.invalid',phone:'123'}
await api.trackSalesforceProfile(user)
assert.equal(sends.length, 2)
api.setSalesforceConsent({tracking:true,profile:true})
await api.trackSalesforceProfile(user)
await api.trackSalesforceContactPointPhone(user)
assert.equal(sends.length, 3)
api.setSalesforceConsent({tracking:true,profile:true,contactDetails:true})
await api.trackSalesforceContactPointPhone(user)
assert.equal(sends.length, 4)
const both = Promise.all([api.fetchSalesforceDecisions(zones),api.fetchSalesforceDecisions(zones)])
await new Promise(resolve => setImmediate(resolve))
assert.equal(requests, 1)
respond({personalizations:[{personalizationPointName:'grid',data:[{id:'airpods'}]},
  {personalizationPointName:'hero',attributes:{headline:'Example'}}]})
const [result] = await both
assert.equal(result.home_hero_banner.headline,'Example')
assert.deepEqual(result.home_featured_products,['airpods'])
const late = api.fetchSalesforceDecisions(zones)
await new Promise(resolve => setImmediate(resolve))
api.setSalesforceConsent({tracking:false})
respond({personalizations:[{personalizationPointName:'grid',data:[{id:'airpods'}]}]})
assert.equal(await late,null)
await api.trackSalesforceAction('Search')
assert.equal(sends.length,4)
console.log('Passed route, schema, registration, SDK, consent, event and decision checks')
