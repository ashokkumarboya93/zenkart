// Optional integration test. Run against an isolated Wrangler preview on port 8799.
// Arguments: saved placeholder Beacon, Playwright Core module path, Chromium executable.
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { products } from '../src/data/products.js'

const [file, driver, executablePath] = process.argv.slice(2)
const { chromium } = await import(pathToFileURL(driver))
const source = await readFile(file,'utf8')
const upload = await readFile('salesforce/sitemap.js','utf8')
const marker = source.lastIndexOf('void 0;')
assert(marker > source.lastIndexOf('// SITEMAP AND INIT') && source.includes('// SITEMAP AND INIT'))
const beacon = source.slice(0,marker) + upload + source.slice(marker+7)
const origin = 'http://localhost:' + (process.env.ZENKART_TEST_PORT || '8799')
const browser = await chromium.launch({executablePath})
try {
  const page = await browser.newPage({serviceWorkers:'block'})
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror',e=>errors.push(e.message))
  page.on('dialog',d=>d.accept())
  let delay = false
  await page.context().route('**/*',async route=>{
    const url = new URL(route.request().url())
    if (url.origin===origin) return route.continue()
    if (url.hostname==='cdn.c360a.salesforce.com' && url.pathname.endsWith('/c360a.min.js')) {
      if (delay) await new Promise(r=>setTimeout(r,500))
      return route.fulfill({body:beacon,contentType:'text/javascript'})
    }
    return route.fulfill({body:'{}',headers:{'access-control-allow-origin':origin,'access-control-allow-credentials':'true','access-control-allow-headers':'*'}})
  })
  await page.addInitScript(()=>{
    window.rows=[]
    document.addEventListener('dataCloud:onEventSend',e=>rows.push(...e.detail.events))
  })
  const visit = path=>page.goto(origin+'/#'+path)
  const button = name=>page.getByRole('button',{name,exact:true}).click()
  const fields = async values=>{
    for (const [name,value] of Object.entries(values)) await page.locator('input[name='+name+']').fill(value)
  }
  const match = async (name,id)=>{
    await page.waitForFunction(([name,id])=>{
      const sdk=window.getSalesforceInteractions?.()
      const active=sdk?.getSitemapResult()?.matchedConfig
      return active?.name===name && (!id || document.querySelector('main')?.dataset.sfProductId===id)
    },[name,id])
    const zones=await page.evaluate(()=>{
      const active=getSalesforceInteractions().getSitemapResult().matchedConfig
      return [(active.contentZones||[]).map(z=>z.name),Array.from(document.querySelectorAll('[data-content-zone]'),e=>e.dataset.contentZone)]
    })
    const expected=name==='Home Page'?['home_hero_banner','home_featured_products']:id?['pdp_related_products']:[]
    assert.deepEqual(zones,[expected,expected])
  }
  await page.goto(origin)
  await page.locator('#consent-reject-optional').click()
  await page.waitForFunction(()=>rows.some(r=>r.eventType==='consentLog' && r.status==='Opt Out'))
  await page.locator('#consent-settings-footer').click()
  await page.locator('#consent-save-preferences').click()
  assert.equal(await page.evaluate(()=>rows.filter(r=>r.eventType==='consentLog' && r.status==='Opt Out').length),1)
  await page.reload()
  await page.evaluate(()=>localStorage.clear())
  await page.reload()
  await page.locator('#consent-accept-all').click()
  await match('Home Page')
  await page.waitForFunction(()=>rows.some(r=>r.eventType==='consentLog' && r.status==='Opt In'))
  const optIns=await page.evaluate(()=>rows.filter(r=>r.eventType==='consentLog' && r.status==='Opt In').length)
  await page.locator('#consent-settings-footer').click()
  await page.locator('#consent-save-preferences').click()
  await page.waitForFunction(n=>rows.filter(r=>r.eventType==='consentLog' && r.status==='Opt In').length===n+1,optIns)
  await page.waitForFunction(()=>rows.some(r=>r.interactionName==='Home Page View'))
  assert.equal(await page.evaluate(()=>rows.filter(r=>r.interactionName==='Page View').length),1)
  delay=true
  await visit('/product/airpods?ref=direct')
  await page.reload()
  await match('Product Detail','airpods')
  delay=false
  await page.addScriptTag({content:upload})
  for(const product of products){
    await visit('/product/'+product.id)
    await match('Product Detail',product.id)
    await page.waitForFunction(id=>rows.some(r=>r.eventType==='catalog' && r.id===id),product.id)
  }
  const views=await page.evaluate(()=>rows.filter(r=>r.eventType==='catalog').map(r=>r.id))
  assert.deepEqual(views,['airpods',...products.map(p=>p.id)])
  assert.equal(await page.evaluate(()=>rows.filter(r=>r.interactionName==='Page View').length),views.length)
  console.log('36 products, direct refresh, zones and page counts passed')
  for(const [path,type] of [['/explore?saved=bag','Shopping Bag'],['/explore?saved=wishlist','Wishlist'],['/checkout','Checkout'],['/orders','Orders'],['/about','About'],['/login','Account'],['/account','Account'],['/register','Account']]){
    await visit(path)
    await match(type)
  }
  const email='audit-'+Date.now()+'@example.invalid',password=crypto.randomUUID()
  await fields({firstName:'Local',lastName:'Fixture',email,phone:'+12025550123',password,confirmPassword:password})
  await page.locator('[name=optInEmail]').check()
  await button('Create account')
  await page.getByText('My Profile',{exact:true}).first().waitFor()
  await visit('/explore?saved=wishlist')
  await match('Wishlist')
  await visit('/explore?category=Electronics')
  await match('Explore')
  await page.locator('[data-sf-search]').fill('AirPods')
  await page.waitForFunction(()=>rows.some(r=>r.interactionName==='Search'))
  await page.locator('[data-sf-action=productClick]').first().click()
  const related=page.locator('[data-sf-action=relatedProductClick]').first()
  const selected=(await related.getAttribute('href')).split('/').pop()
  await related.click()
  await match('Product Detail',selected)
  await page.locator('.detail-actions [data-sf-action=wishlistAdd]').click()
  await page.locator('.detail-actions [data-sf-action=wishlistRemove]').click()
  await page.locator('[data-sf-action=affiliateClick]').click()
  await page.locator('[data-sf-action=bagAdd]').click()
  await page.locator('[data-sf-action=bagRemove]').click()
  await page.locator('[data-sf-action=bagAdd]').click()
  await page.locator('[data-sf-action=bagRemove]').waitFor()
  await visit('/explore?saved=bag')
  await match('Shopping Bag')
  await page.locator('button[aria-label^="Increase quantity"]').click()
  await page.waitForFunction(()=>rows.some(r=>r.interactionName==='Bag Quantity Updated'))
  await page.getByRole('link',{name:'Checkout',exact:true}).click()
  await match('Checkout')
  await button('Add delivery address')
  await fields({label:'Home',recipient:'Local Fixture',street:'123 Example',city:'Pune',region:'Maharashtra',postalCode:'411001',country:'India'})
  await button('Save address')
  await button('Place Order')
  await match('Orders')
  await button('Cancel order')
  await page.getByText('Cancelled',{exact:true}).waitFor()
  const uuid=page.url().split('/').pop()
  assert.match(uuid,/^[0-9a-f-]{36}$/i)
  await visit('/orders')
  await page.getByText('Cancelled',{exact:true}).waitFor()
  await visit('/account')
  await button('Sign out')
  await page.getByRole('heading',{name:'Sign in to ZenKart'}).waitFor()
  await fields({email,password})
  await page.locator('form.account-form').getByRole('button',{name:'Sign in',exact:true}).click()
  await page.waitForFunction(()=>rows.some(r=>r.interactionName==='Customer Login'))
  await button('Save profile')
  await page.waitForFunction(()=>rows.filter(r=>r.eventType==='identity' && r.isAnonymous==='0').length===3)
  const rows=await page.evaluate(()=>window.rows)
  const identities=rows.filter(r=>r.eventType==='identity' && r.isAnonymous==='0')
  const customerId=identities[0].customerId
  assert.match(customerId,/^ZK2026\d{2,}$/)
  for(const row of rows.filter(r=>r.eventType==='zenkartProfile').concat(identities)) assert.equal(row.customerId,customerId)
  assert.equal(identities.length,3)
  for(const row of identities) {
    assert.equal(row.firstName,'Local')
    assert.equal(row.lastName,'Fixture')
    assert.equal(row.email,email)
    assert.equal(row.phoneNumber,'+12025550123')
    assert.equal(row.category,'Profile')
    assert(row.deviceId && row.sessionId && row.eventId && Date.parse(row.dateTime))
  }
  assert.equal(rows.filter(r=>r.eventType==='order').length,1)
  const items=rows.filter(r=>r.eventType==='orderItem')
  const order=rows.find(r=>r.eventType==='order')
  assert(order.cartId)
  assert(rows.filter(r=>['cart','cartItem'].includes(r.eventType)).every(r=>r.cartId===order.cartId))
  const registration=rows.findIndex(r=>r.interactionName==='Customer Registration')
  for(const purpose of ['ZenKart Email Subscription','ZenKart WhatsApp Subscription']){
    assert(rows.slice(0,registration).some(r=>r.eventType==='consentLog' && r.purpose===purpose && r.status===(purpose.includes('Email')?'Opt In':'Opt Out')))
  }
  assert(rows.slice(0,registration).some(r=>r.eventType==='contactPointPhone'))
  assert.equal(items.length,1)
  assert.equal(items[0].orderEventId,rows.find(r=>r.eventType==='order').eventId)
  assert.equal(items[0].catalogObjectId,selected)
  assert.equal(items[0].quantity,2)
  assert.equal(rows.find(r=>r.interactionName==='Related Product Click').productId,selected)
  assert.equal(rows.filter(r=>r.eventType==='cartItem').length,4)
  assert(rows.filter(r=>r.eventType==='cartItem').every(r=>r.catalogObjectId===selected))
  for(const name of ['Customer Registration','Customer Login','Customer Logout','Product Listing View',
    'Category View','Search','Product Click','Related Product Click','Affiliate Click','Wishlist Add',
    'Wishlist Remove','Bag Quantity Updated','View Bag','Begin Checkout','Order Cancelled']){
    assert.equal(rows.filter(r=>r.interactionName===name).length,1,name)
  }
  assert.deepEqual(rows.filter(r=>r.eventType==='cart').map(r=>r.interactionName),['Add To Cart','Remove From Cart','Add To Cart','Replace Cart'])
  assert(rows.every(r=>![r.pageUrl,r.sourceUrl,r.sourceUrlReferrer].some(url=>url?.includes(uuid))))
  assert.equal(rows.find(r=>r.interactionName==='Order Cancelled').orderId,order.orderId)
  await visit('/product/airpods')
  await page.locator('[data-sf-action=bagAdd]').click()
  await page.locator('[data-sf-action=bagRemove]').waitFor()
  await visit('/checkout')
  await page.locator('[name=optInWhatsApp]').check()
  await button('Place Order')
  for(const status of ['Processing','Shipped','Delivered']) {
    await button('Demo: Mark '+status)
    await page.waitForFunction(status=>rows.some(r=>r.orderStatus===status),status)
  }
  const second=await page.evaluate(()=>rows.filter(r=>r.eventType==='order').at(-1))
  assert(second.cartId && second.cartId!==order.cartId)
  assert(await page.evaluate(id=>rows.some(r=>r.orderId===id && r.interactionName==='Order Delivered'),second.orderId))
  assert(await page.evaluate(()=>rows.some(r=>r.purpose==='ZenKart WhatsApp Subscription' && r.status==='Opt In')))
  console.log('Channel receipts, cart rotation, purchase and delivery transitions passed')
  await page.locator('#consent-settings-footer').click()
  await page.getByLabel('Personalization Cookies').uncheck()
  await page.locator('#consent-save-preferences').click()
  await page.waitForFunction(()=>rows.some(r=>r.status==='Opt Out'))
  const count=await page.evaluate(()=>rows.length)
  await visit('/about')
  await page.waitForTimeout(350)
  assert.equal(await page.evaluate(()=>rows.length),count)
  await page.locator('#consent-settings-footer').click()
  await page.getByLabel('Personalization Cookies').check()
  await page.locator('#consent-save-preferences').click()
  await match('About')
  await page.waitForFunction(n=>rows.slice(n).some(r=>r.interactionName==='Page View'),count)
  await visit('/account')
  await button('Sign out')
  await page.getByRole('heading',{name:'Sign in to ZenKart'}).waitFor()
  await visit('/register')
  await fields({firstName:'Second',lastName:'Fixture',email:'second-'+email,phone:'+12025550124',password,confirmPassword:password})
  const secondRegistration=page.waitForResponse(r=>r.url().endsWith('/api/account/password/register'))
  await button('Create account')
  const next=(await (await secondRegistration).json()).account.customerId
  assert.match(next,/^ZK2026\d{2,}$/)
  assert.equal(Number(next.slice(6)),Number(customerId.slice(6))+1)
  assert.deepEqual(errors,[])
  console.log('Local order, cancellation, sign-in and withdrawal passed')
} finally { await browser.close() }
