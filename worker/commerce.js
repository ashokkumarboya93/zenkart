import { argon2id } from '@noble/hashes/argon2.js'
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js'
import { products } from '../src/data/products.js'

const catalogue = new Map(products.map(product => [product.id, product]))
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const field = (value, max) => typeof value === 'string' && value.trim().length <= max ? value.trim() : ''
const validEmail = value => emailPattern.test(value) && value.length <= 254
const validPassword = value => typeof value === 'string' && value.length >= 12 && value.length <= 128
const phonePattern = /^\+?[0-9 ()-]{7,24}$/
const person = body => ({
  firstName: field(body.firstName, 60), lastName: field(body.lastName, 60),
  email: field(body.email, 254).toLowerCase(), phone: field(body.phone, 24),
})
const validPerson = p => p.firstName && p.lastName && validEmail(p.email)
  && phonePattern.test(p.phone) && p.phone.replace(/\D/g,'').length >= 7 && p.phone.replace(/\D/g,'').length <= 15
const passwordKey = (password, salt) => argon2id(password, salt, { p: 1, t: 2, m: 19456, dkLen: 32 })
function passwordHash(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return 'argon2id-v19-m19456-t2-p1$' + bytesToHex(salt) + '$' + bytesToHex(passwordKey(password, salt))
}
function checkPassword(password, hash) {
  const [version, salt, expected] = hash.split('$')
  return version === 'argon2id-v19-m19456-t2-p1'
    && crypto.subtle.timingSafeEqual(passwordKey(password, hexToBytes(salt)), hexToBytes(expected))
}
const safeOrder = row => ({ id: row.id, status: row.status === 'cancelled' ? 'Cancelled' : row.fulfillment, createdAt: row.created_at,
  total: row.total_paise / 100, items: JSON.parse(row.items), address: JSON.parse(row.address) })

export function accountDetails(row) {
  return { customerId: row.customerId, name: row.name, email: row.email, firstName: row.first_name, lastName: row.last_name,
    phone: row.phone, marketing: Boolean(row.marketing), optInEmail: Boolean(row.marketing), optInWhatsApp: Boolean(row.whatsapp), passwordEnabled: Boolean(row.password_enabled) }
}

export async function commerceRequest(route, method, body, request, db, { reply, session, currentAccount, allowAttempt, assignCustomerId }) {
  const error = (message, status = 400) => reply({ error: message }, status)
  if (route === 'password/register' || route === 'password/login') {
    if (!await allowAttempt(request, db)) return error('Too many attempts. Try again in a few minutes.', 429)
    const { password } = body
    const email = field(body.email, 254).toLowerCase()
    if (route.endsWith('/login')) {
      if (!validEmail(email) || typeof password !== 'string' || password.length > 128) return error('Email or password is incorrect.', 401)
      const row = await db.prepare('SELECT a.*, c.password_hash, 1 AS password_enabled FROM password_credentials c JOIN accounts a ON a.id=c.account_id WHERE c.email=?').bind(email).first()
      if (!row) {
        passwordHash(password)
        return error('Email or password is incorrect.', 401)
      }
      if (!checkPassword(password, row.password_hash)) return error('Email or password is incorrect.', 401)
      const active = await session(db, row.id)
      const issued = await db.prepare(`INSERT INTO sessions (token_hash, account_id, expires_at)
        SELECT ?,?,? FROM password_credentials WHERE account_id=? AND email=? AND password_hash=?`)
        .bind(active.tokenHash, row.id, active.expiresAt, row.id, email, row.password_hash).run()
      if (!issued.meta.changes) return error('Email or password is incorrect.', 401)
      return reply({ account: accountDetails(row) }, 200, { 'Set-Cookie': active.header })
    }
    const p = person(body)
    if (!validPerson(p)) return error('Enter your first and last names, a valid email, and a valid phone number.')
    if (!validPassword(password) || password !== body.confirmPassword) return error('Use 12–128 characters and enter the same password twice.')
    if (await db.prepare('SELECT id FROM accounts WHERE lower(email)=?').bind(p.email).first()) {
      return error('An account already uses that email. Try signing in, including with a passkey.', 409)
    }
    const hash = passwordHash(password)
    const id = crypto.randomUUID()
    const name = p.firstName + ' ' + p.lastName
    const active = await session(db, id)
    let customerId
    try {
      const written = await db.batch([
        db.prepare('INSERT INTO accounts (id,name,email,first_name,last_name,phone,marketing,whatsapp) VALUES (?,?,?,?,?,?,?,?)').bind(id,name,p.email,p.firstName,p.lastName,p.phone,Number(body.optInEmail === true),Number(body.optInWhatsApp === true)),
        db.prepare('INSERT INTO password_credentials (account_id,email,password_hash) VALUES (?,?,?)').bind(id,p.email,hash),
        active.statement,
        ...assignCustomerId(db, id),
      ])
      customerId = written.at(-1).results[0].customerId
    } catch (cause) {
      if (await db.prepare('SELECT account_id FROM password_credentials WHERE email=?').bind(p.email).first()) return error('An account already uses that email.',409)
      throw cause
    }
    return reply({ account: { ...p, name, customerId, marketing:body.optInEmail === true, optInEmail:body.optInEmail === true, optInWhatsApp:body.optInWhatsApp === true, passwordEnabled:true } }, 201, { 'Set-Cookie': active.header })
  }

  const account = await currentAccount(request, db)
  if (!account) return error('Sign in to continue.', 401)
  const id = account.id
  if (route === 'details') {
    const p = person(body)
    if (!validPerson(p)) return error('Enter your first and last names, a valid email, and a valid phone number.')
    const credential = await db.prepare('SELECT * FROM password_credentials WHERE account_id=?').bind(id).first()
    if (credential && p.email !== credential.email) {
      if (typeof body.currentPassword !== 'string' || body.currentPassword.length > 128 ||
        !checkPassword(body.currentPassword, credential.password_hash)) return error('Enter your current password to change your email.', 403)
    }
    if (p.email !== account.email.toLowerCase() && await db.prepare('SELECT id FROM accounts WHERE lower(email)=? AND id<>?').bind(p.email,id).first()) return error('That email is already in use.',409)
    const name = p.firstName + ' ' + p.lastName
    const marketing = body.optInEmail ?? body.marketing ?? Boolean(account.marketing)
    try {
      await db.batch([
        db.prepare('UPDATE accounts SET name=?,email=?,first_name=?,last_name=?,phone=?,marketing=?,whatsapp=? WHERE id=?').bind(name,p.email,p.firstName,p.lastName,p.phone,Number(marketing === true),Number(body.optInWhatsApp ?? account.whatsapp),id),
        db.prepare('UPDATE password_credentials SET email=? WHERE account_id=?').bind(p.email,id),
      ])
    } catch (cause) {
      if (await db.prepare('SELECT account_id FROM password_credentials WHERE email=? AND account_id<>?').bind(p.email,id).first()) return error('That email is already in use.',409)
      throw cause
    }
    return reply({ account:{...p,name,customerId:account.customerId,marketing,optInEmail:marketing,optInWhatsApp:Boolean(body.optInWhatsApp ?? account.whatsapp),passwordEnabled:!!credential} })
  }

  if (route === 'password/change') {
    if (!await allowAttempt(request, db)) return error('Too many attempts. Try again in a few minutes.',429)
    const credential = await db.prepare('SELECT * FROM password_credentials WHERE account_id=?').bind(id).first()
    if (!validPassword(body.password) || body.password !== body.confirmPassword) return error('Use 12–128 characters and enter the same password twice.')
    if (credential && (typeof body.currentPassword !== 'string' || body.currentPassword.length > 128 || !checkPassword(body.currentPassword,credential.password_hash))) return error('Current password is incorrect.',403)
    const email = account.email.toLowerCase()
    if (!validEmail(email)) return error('Save a valid email address in your profile first.')
    if (!credential && await db.prepare('SELECT id FROM accounts WHERE lower(email)=? AND id<>?').bind(email,id).first()) return error('Choose a unique email address before adding a password.',409)
    const hash = passwordHash(body.password)
    const active = await session(db,id)
    // Only authenticated, current credential changes can revoke existing sessions.
    const update = credential
      ? db.prepare('UPDATE password_credentials SET password_hash=? WHERE account_id=? AND password_hash=?').bind(hash,id,credential.password_hash)
      : db.prepare('INSERT INTO password_credentials (account_id,email,password_hash) SELECT id,lower(email),? FROM accounts WHERE id=? AND lower(email)=? ON CONFLICT DO NOTHING').bind(hash,id,email)
    const [written] = await db.batch([
      update,
      db.prepare('DELETE FROM sessions WHERE account_id=? AND EXISTS(SELECT 1 FROM password_credentials WHERE account_id=? AND password_hash=?)').bind(id,id,hash),
      db.prepare('INSERT INTO sessions (token_hash,account_id,expires_at) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM password_credentials WHERE account_id=? AND password_hash=?)').bind(active.tokenHash,id,active.expiresAt,id,hash),
    ])
    if (!written.meta.changes) return error('Account settings changed. Please retry.',409)
    return reply({ account:{...accountDetails(account),passwordEnabled:true} },200,{'Set-Cookie':active.header})
  }

  if (route === 'addresses' && method === 'GET') {
    const { results } = await db.prepare('SELECT id, details FROM addresses WHERE account_id=? ORDER BY rowid').bind(id).all()
    return reply({ addresses:results.map(row=>({id:row.id,...JSON.parse(row.details)})) })
  }
  if (route === 'addresses/save') {
    const address = Object.fromEntries(['label','recipient','street','city','region','postalCode','country'].map(key=>[key,field(body[key],key==='street'?180:80)]))
    if (Object.values(address).some(value=>!value)) return error('Complete every address field.')
    const details = JSON.stringify(address)
    if (body.id) {
      const r=await db.prepare('UPDATE addresses SET details=? WHERE id=? AND account_id=?').bind(details,field(body.id,36),id).run()
      if (!r.meta.changes) return error('Address not found.',404)
      return reply({ address:{id:body.id,...address} })
    }
    const addressId=crypto.randomUUID()
    const r=await db.prepare('INSERT INTO addresses SELECT ?,?,? WHERE (SELECT count(*) FROM addresses WHERE account_id=?)<20').bind(addressId,id,details,id).run()
    if (!r.meta.changes) return error('You can save up to 20 addresses.')
    return reply({address:{id:addressId,...address}},201)
  }
  if (route === 'addresses/delete') {
    const r=await db.prepare('DELETE FROM addresses WHERE id=? AND account_id=?').bind(field(body.id,36),id).run()
    return r.meta.changes ? reply({ok:true}) : error('Address not found.',404)
  }

  if (route === 'wishlist' || route === 'wishlist/item') {
    let changed = false
    if (route === 'wishlist/item') {
      const { productId, saved } = body
      if (!catalogue.has(productId) || typeof saved !== 'boolean') return error('Choose a valid wishlist product.')
      const statement = saved
        ? 'INSERT INTO customer_wishlist (account_id, product_id) VALUES (?, ?) ON CONFLICT DO NOTHING'
        : 'DELETE FROM customer_wishlist WHERE account_id=? AND product_id=?'
      const result = await db.prepare(statement).bind(id, productId).run()
      changed = result.meta.changes > 0
    }
    const { results } = await db.prepare('SELECT product_id FROM customer_wishlist WHERE account_id=? ORDER BY rowid').bind(id).all()
    return reply({ wishlist: results.map(row => row.product_id), changed })
  }
  if (route === 'cart' && method === 'GET') {
    const row=await db.prepare('SELECT items FROM customer_carts WHERE account_id=?').bind(id).first()
    return reply({ cart:JSON.parse(row?.items ?? '{}') })
  }
  if (route === 'cart/merge') {
    const items = Object.fromEntries(Object.entries(body.items ?? {}).filter(([key,value]) =>
      catalogue.has(key) && Number.isInteger(value) && value > 0 && value <= 99))
    const row = await db.prepare(`INSERT INTO customer_carts(account_id,items,revision) VALUES(?,?,?)
      ON CONFLICT(account_id) DO UPDATE SET items=json_patch(excluded.items,items), revision=excluded.revision RETURNING items`)
      .bind(id,JSON.stringify(items),crypto.randomUUID()).first()
    return reply({ cart:JSON.parse(row.items) })
  }
  if (route === 'cart/item') {
    const {productId,quantity}=body
    if (!catalogue.has(productId) || !Number.isInteger(quantity) || quantity<0 || quantity>99) return error('Choose a valid product quantity.')
    const path='$."'+productId+'"'
    const row=await db.prepare(`INSERT INTO customer_carts(account_id,cart_id,items,revision) VALUES(?,?,CASE WHEN ?>0 THEN json_set('{}',?,?) ELSE '{}' END,?)
      ON CONFLICT(account_id) DO UPDATE SET items=CASE WHEN ?>0 THEN json_set(items,?,?) ELSE json_remove(items,?) END, cart_id=COALESCE(customer_carts.cart_id,excluded.cart_id), revision=excluded.revision RETURNING items,cart_id`)
      .bind(id,crypto.randomUUID(),quantity,path,quantity,crypto.randomUUID(),quantity,path,quantity,path).first()
    return reply({cart:JSON.parse(row.items),cartId:row.cart_id})
  }
  if (route === 'orders' && method === 'GET') {
    const {results}=await db.prepare('SELECT * FROM orders WHERE account_id=? ORDER BY created_at DESC, rowid DESC').bind(id).all()
    return reply({orders:results.map(safeOrder)})
  }
  if (route.startsWith('orders/') && method === 'GET') {
    const row=await db.prepare('SELECT * FROM orders WHERE account_id=? AND id=?').bind(id,route.slice(7)).first()
    return row ? reply({order:safeOrder(row)}) : error('Order not found.',404)
  }
  if (route === 'orders/advance') {
    const next = new Map([['Confirmed','Processing'],['Processing','Shipped'],['Shipped','Delivered']]).get(body.status)
    if (!next) return error('This order cannot advance.',409)
    const row = await db.prepare("UPDATE orders SET fulfillment=? WHERE id=? AND account_id=? AND status='placed' AND fulfillment=? RETURNING *")
      .bind(next,field(body.id,36),id,body.status).first()
    return row ? reply({order:safeOrder(row)}) : error('Order status changed. Refresh your orders.',409)
  }
  if (route === 'orders/cancel') {
    const row=await db.prepare("UPDATE orders SET status='cancelled' WHERE id=? AND account_id=? AND status='placed' AND fulfillment IN ('Confirmed','Processing') RETURNING *").bind(field(body.id,36),id).first()
    return row ? reply({order:safeOrder(row)}) : error('This order cannot be cancelled.',409)
  }
  if (route === 'orders/place') {
    const requestId=field(body.requestId,36)
    if (!/^[0-9a-f-]{36}$/.test(requestId)) return error('Invalid checkout request.')
    const existing=await db.prepare('SELECT * FROM orders WHERE account_id=? AND request_id=?').bind(id,requestId).first()
    if (existing) return reply({order:safeOrder(existing),created:false})
    const addressId=field(body.addressId,36)
    const address=await db.prepare('SELECT details FROM addresses WHERE id=? AND account_id=?').bind(addressId,id).first()
    if (!address) return error('Select a saved delivery address.')
    // Assign an identifier on first checkout for carts created before the migration.
    const cart=await db.prepare('UPDATE customer_carts SET cart_id=COALESCE(cart_id,?) WHERE account_id=? RETURNING items,revision,cart_id')
      .bind(crypto.randomUUID(),id).first()
    const items=Object.entries(JSON.parse(cart?.items ?? '{}')).flatMap(([productId,quantity])=>{
      const product=catalogue.get(productId)
      return product ? [{productId,quantity,name:product.name,price:product.price}] : []
    })
    if (!items.length) return error('Your cart is empty.',409)
    if (JSON.stringify(Object.entries(body.cart ?? {}).sort()) !== JSON.stringify(Object.entries(JSON.parse(cart.items)).sort())) return error('Your cart changed. Reload checkout to review it.',409)
    const orderId=crypto.randomUUID()
    const total=items.reduce((sum,item)=>sum+Math.round(item.price*100)*item.quantity,0)
    if (body.expectedTotal !== total) return error('The order total changed. Reload checkout to review it.',409)
    const [order]=await db.batch([
      db.prepare(`INSERT INTO orders (id,account_id,request_id,items,address,total_paise,status,created_at) SELECT ?,?,?,?,addresses.details,?,'placed',? FROM customer_carts JOIN addresses ON addresses.account_id=customer_carts.account_id
       WHERE customer_carts.account_id=? AND revision=? AND addresses.id=? AND addresses.details=? ON CONFLICT DO NOTHING RETURNING *`)
        .bind(orderId,id,requestId,JSON.stringify(items),total,new Date().toISOString(),id,cart.revision,addressId,address.details),
      db.prepare("UPDATE customer_carts SET items='{}', cart_id=NULL, revision=? WHERE account_id=? AND revision=? AND EXISTS(SELECT 1 FROM orders WHERE id=? AND account_id=?)")
        .bind(crypto.randomUUID(),id,cart.revision,orderId,id),
      db.prepare("UPDATE accounts SET marketing=COALESCE(?,marketing),whatsapp=COALESCE(?,whatsapp) WHERE id=? AND EXISTS(SELECT 1 FROM orders WHERE id=? AND account_id=?)")
        .bind(typeof body.optInEmail === "boolean" ? Number(body.optInEmail) : null, typeof body.optInWhatsApp === "boolean" ? Number(body.optInWhatsApp) : null,id,orderId,id),
    ])
    if (order.results[0]) return reply({order:safeOrder(order.results[0]),cartId:cart.cart_id,created:true},201)
    const duplicate=await db.prepare('SELECT * FROM orders WHERE account_id=? AND request_id=?').bind(id,requestId).first()
    return duplicate ? reply({order:safeOrder(duplicate),created:false}) : error('Your cart or delivery address changed. Review checkout and retry.',409)
  }
  return error('Account action not found.',404)
}
