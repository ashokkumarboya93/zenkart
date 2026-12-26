import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { build } from 'esbuild'
import { runInNewContext } from 'node:vm'
import { createHash } from 'node:crypto'
import { products } from '../src/data/products.js'

globalThis.window = Object.assign(new EventTarget(), { location: { hash: '#/', origin: 'https://example.test', pathname: '/' } })
globalThis.document = Object.assign(new EventTarget(), { documentElement: { dataset: { sfPageUrl: 'home' } } })
const script = await readFile('salesforce/sitemap.js','utf8')
assert.doesNotMatch(script, /\b(import|export|require|React|Vite)\b/)
let config, attempts = 0, reinit = 0, current
document.querySelector = selector => selector === 'main.product-detail[data-sf-product-id]' && current
  ? {dataset:{sfProductId:current.id, sfProductName:current.name, sfPrice:String(current.price)}} : null
const warnings = []
const context = {window,document,URLSearchParams,setTimeout,clearTimeout,console:{warn:msg=>warnings.push(msg)}}
const tick = () => new Promise(resolve => setImmediate(resolve))
window.SalesforceInteractions = {
  initSitemap(next) {
    if (++attempts === 1) throw Error('Expected failure')
    config = next
    return true
  },
  reinit() { reinit++ },
}
runInNewContext(script,context)
runInNewContext(script,context)
assert.equal(attempts,0)
window.__zenkartTrackingReady = true
const notify = () => window.dispatchEvent(new Event('zenkart:tracking-changed'))
notify()
await new Promise(resolve=>setTimeout(resolve,1100))
assert.equal(attempts,2)
assert.deepEqual(warnings,['[ZenKart] Managed sitemap unavailable'])
runInNewContext(script,context)
notify()
notify()
await tick()
assert.equal(attempts,2)
assert.equal(config.pageTypes.length,9)
assert.deepEqual(Array.from(config.pageTypes).flatMap(p=>p.contentZones || []).map(z=>[z.name,z.selector]),[
  ['home_hero_banner','#home-hero-banner'],['home_featured_products','#home-featured-products'],
  ['pdp_related_products','#pdp-related-products']])
function matchPage(hash) {
  window.location.hash = hash
  const matches = config.pageTypes.filter(p => p.isMatch())
  assert(matches.length <= 1)
  return matches[0]?.name ?? null
}
const order = '#/orders/' + crypto.randomUUID()
for (const [hash, expected] of [
  ['', 'Home Page'], ['#/', 'Home Page'], ['#/product/airpods', null], ['#/?section=trending', 'Home Page'], ['#/explore?saved=wishlist', 'Wishlist'],
  ['#/Explore/?saved=bag', 'Shopping Bag'], ['#/explore?category=Watches', 'Explore'],
  ['#/LOGIN', 'Account'], ['#/register', 'Account'], ['#/account/', 'Account'], ['#/about', 'About'],
  ['#/checkout?test=1', 'Checkout'], ['#/orders', 'Orders'], [order, 'Orders'],
  ['#/orders/' + '-'.repeat(36), null], ['#/product/AIRPODS', null], ['#/product/missing', null],
  ['#/about-other', null], ['#/explore-more', null], ['#/product/airpods/extra', null],
]) assert.equal(matchPage(hash), expected, hash)
for (const p of products) {
  current = p
  assert.equal(matchPage('#/Product/' + p.id + '/?ref=test'), 'Product Detail')
  assert.equal(matchPage('#/product/' + p.id.toUpperCase()), null)
  const catalogObject = {id:p.id,type:'Product'}
  config.global.onActionEvent({interaction:{catalogObject}})
  assert.equal(catalogObject.attributes.price,p.price)
  assert.equal(catalogObject.attributes.name,p.name)
}
const commit = () => window.dispatchEvent(new Event('zenkart:route-committed'))
commit()
await tick()
commit()
assert.equal(reinit,1)
window.__zenkartTrackingReady = false
notify()
window.location.hash = '#/about'
commit()
assert.equal(reinit,1)
window.__zenkartTrackingReady = true
notify()
await tick()
assert.equal(reinit,2)
assert.equal(attempts,2)
// An uncommitted hash must not consume the next route's evaluation.
let finish
const visits = []
window.SalesforceInteractions.reinit = () => {
  visits.push(window.location.hash)
  return new Promise(resolve => { finish = resolve })
}
window.location.hash = '#/explore'
commit()
window.location.hash = '#/product/airpods'
finish()
await tick()
assert.deepEqual(visits,['#/explore'])
commit()
window.location.hash = '#/checkout'
commit()
window.location.hash = '#/orders'
commit()
finish()
await tick()
assert.deepEqual(visits,['#/explore','#/product/airpods','#/orders'])
finish()
await tick()
const unrelated = {type:'Product',id:'unrelated'}
config.global.onActionEvent({interaction:{catalogObject:unrelated}})
assert.equal(unrelated.attributes,undefined)
window.__zenkartTrackingReady = false
notify()

const { records } = JSON.parse(await readFile('web-connector-schema.json'))
assert.equal(records.length, 13)
const expected = {
  Engagement: 'cart cartItem catalog consentLog order orderItem zenkartInteraction',
  Profile: 'contactPointAddress contactPointEmail contactPointPhone identity partyIdentification zenkartProfile',
}
for (const [category,names] of Object.entries(expected)) {
  assert.deepEqual(records.filter(r=>r.category===category).map(r=>r.developerName).sort(),names.split(' ').sort())
}
// Pin the reviewed connector contract, ignoring labels and formatting.
const contract = records.map(r=>[r.developerName,r.category,r.externalDataTranFields.map(f=>
  [f.developerName,f.dataType,f.isDataRequired,f.primaryIndexOrder])])
assert.equal(createHash('sha256').update(JSON.stringify(contract)).digest('hex'),
  "d864d662bec931c4de3e4a8378c7c359097ecc801a7cbbf14650fb37f4ac9851")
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

// Bundle with test-only point names. No network, credentials or external test runner.
const bundle = await build({entryPoints:['src/services/analytics.js'], bundle:true, write:false, format:'esm',
  define:{'import.meta.env':JSON.stringify({VITE_SF_HERO_POINT:'hero', VITE_SF_FEATURED_POINT:'grid', VITE_SF_RELATED_POINT:'related'})}})
const api = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
let starts = 0, requests = 0, respond
const sends = []
window.SalesforceInteractions = {
  init() { if (++starts === 1) throw Error('Expected failure') },
  initSitemap: () => { attempts++; return true }, reinit() {}, updateConsents() {}, sendEvent(e) { sends.push(e) },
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
const sensitive = {sourceUrl:'https://example.test/#/login?next='+encodeURIComponent(order.slice(1)),sourceUrlReferrer:order}
document.dispatchEvent(new CustomEvent('test-before',{detail:{events:[sensitive]}}))
assert.equal(sensitive.sourceUrl,'https://example.test/#/login')
assert.equal(sensitive.sourceUrlReferrer,'#/orders/detail')
const user = {customerId:'ZK202601',name:'Test',email:'test@example.invalid',phone:'123'}
await api.trackSalesforceProfile(user)
assert.equal(sends.length, 2)
api.setSalesforceConsent({tracking:true,profile:true})
await api.trackSalesforceProfile(user)
await api.trackSalesforceContactPointPhone(user)
assert.equal(sends.length, 4)
for (const event of sends.slice(2,4)) assert.equal(event.user.attributes.customerId,user.customerId)
api.setSalesforceConsent({tracking:true,profile:true,contactDetails:true})
await api.trackSalesforceContactPointPhone(user)
assert.equal(sends.length, 5)
const both = Promise.all([api.fetchSalesforceDecisions(zones),api.fetchSalesforceDecisions(zones)])
await new Promise(resolve => setImmediate(resolve))
assert.equal(requests, 1)
respond({personalizations:[{personalizationPointName:'grid',data:[{id:'airpods'}]},
  {personalizationPointName:'hero',attributes:{headline:'Example'}}]})
const [result] = await both
assert.equal(result.home_hero_banner.headline,'Example')
assert.deepEqual(result.home_featured_products,['airpods'])
window.SalesforceInteractions.Personalization.fetch = async (names, context) => {
  assert.deepEqual(names,['related'])
  assert.deepEqual(context,{anchorId:products[0].id,Category:products[0].category})
  return {personalizations:[{personalizationPointName:'related',data:[
    {GoodsProduct:{GoodsProductId:'airpods'}},{ssot__Id__c:'airpods-max'},{id:'backpack'}
  ]}]}
}
assert.deepEqual((await api.fetchSalesforceDecisions(['pdp_related_products'],products[0])).pdp_related_products,
  ['airpods','airpods-max','backpack'])
window.SalesforceInteractions.Personalization.fetch = () => new Promise(resolve => {respond = resolve})
const late = api.fetchSalesforceDecisions(zones)
await new Promise(resolve => setImmediate(resolve))
api.setSalesforceConsent({tracking:false})
respond({personalizations:[{personalizationPointName:'grid',data:[{id:'airpods'}]}]})
assert.equal(await late,null)
await api.trackSalesforceAction('Search')
assert.equal(sends.length,5)
api.setSalesforceConsent({tracking:true,profile:true,contactDetails:true})
await tick()
assert.equal(attempts,2)
const p = products[0]
await api.trackSalesforceBag(p,true,2)
await api.trackSalesforceBag(p,false,2)
await api.trackSalesforceOrder({id:'sample',total:p.price*2,items:[{productId:p.id,quantity:2,price:p.price}]})
const [add,remove,purchase] = sends.slice(-3).map(e=>e.interaction)
assert.deepEqual([add.name,remove.name,purchase.name],['Add To Cart','Remove From Cart','Purchase'])
assert.deepEqual(add.lineItem,purchase.order.lineItems[0])
assert.equal(add.lineItem.catalogObjectId,p.id)
assert.equal(purchase.order.totalValue,add.lineItem.price*add.lineItem.quantity)
for (const [name, payload] of [['cartItem',add.lineItem],['orderItem',purchase.order.lineItems[0]],
  ['zenkartProfile',sends[3].user.attributes],['contactPointPhone',sends[4].user.attributes]]) {
  const fields = records.find(r=>r.developerName===name).externalDataTranFields
  for (const [key,value] of Object.entries(payload)) {
    assert.equal(fields.find(f=>f.developerName===key)?.dataType,typeof value==='number'?'Number':'Text')
  }
}
// Optional full serialized event capture from an isolated synthetic SDK run.
if (process.argv[2]) {
  const rows = JSON.parse(await readFile(process.argv[2], 'utf8'))
  const ids = new Map()
  for (const row of rows) {
    assert(row.eventId && !ids.has(row.eventId))
    ids.set(row.eventId,row)
    if (row.eventType === 'MetadataUpdate') continue // SDK-only consent metadata
    const record = records.find(r=>r.developerName === row.eventType)
    assert(record, row.eventType)
    assert.equal(row.category,record.category)
    const fields = record.externalDataTranFields
    for (const field of fields) {
      const value = row[field.developerName]
      if (value == null && !field.isDataRequired) continue
      assert.equal(typeof value,field.dataType === 'Number' ? 'number' : 'string',field.developerName)
      if (field.dataType === 'DateTime') assert(Number.isFinite(Date.parse(value)))
    }
    for (const key of Object.keys(row)) assert(fields.some(f=>f.developerName===key), key)
  }
  for (const row of rows) {
    if (row.eventType === 'cartItem') assert.equal(ids.get(row.cartEventId)?.eventType,'cart')
    if (row.eventType === 'orderItem') assert.equal(ids.get(row.orderEventId)?.eventType,'order')
  }
  for (const r of records) assert(rows.some(row=>row.eventType===r.developerName),r.developerName)
  console.log('Verified all 13 serialized record types and child keys')
}
console.log('Passed route, schema, registration, SDK, consent, event and decision checks')
