import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server'
import { accountDetails, commerceRequest } from './commerce.js'

const sessionCookie = '__Host-zenkart-session'
const challengeCookie = '__Host-zenkart-challenge'
const sessionAge = 60 * 60 * 24 * 14
const challengeAge = 300
const encoder = new TextEncoder()

const reply = (data, status = 200, extra = {}) => Response.json(data, {
  status, headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', ...extra },
})

function cookie(name, value, maxAge) {
  return `${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${maxAge}`
}

function getCookie(request, name) {
  const value = request.headers.get('Cookie')?.match(new RegExp(`(?:^|;\\s*)${name}=([a-f0-9]{64})(?:;|$)`))
  return value?.[1]
}

const now = () => Math.floor(Date.now() / 1000)
const toHex = (bytes) => Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('')
const randomToken = () => toHex(crypto.getRandomValues(new Uint8Array(32)))
const hashToken = async (token) => toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(token))))

function profile(body) {
  const name = typeof body?.name === 'string' ? body.name.trim() : ''
  const email = typeof body?.email === 'string' ? body.email.trim() : ''
  if (!name || name.length > 80) return null
  if (email.length > 254 || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return null
  return { name, email }
}

const assignedCustomerId = "(SELECT printf('ZK2026%02d', number) FROM customer_numbers WHERE account_id=accounts.id)"

// Include both statements in the same D1 transaction as the new account.
function assignCustomerId(db, id) {
  return [
    db.prepare('INSERT INTO customer_numbers(account_id) VALUES (?)').bind(id),
    db.prepare(`UPDATE accounts SET customerId=${assignedCustomerId} WHERE id=? RETURNING customerId`).bind(id),
  ]
}

async function backfillCustomerIds(db) {
  if (!await db.prepare('SELECT 1 FROM accounts WHERE customerId IS NULL LIMIT 1').first()) return
  await db.batch([
    db.prepare('INSERT INTO customer_numbers(account_id) SELECT id FROM accounts WHERE customerId IS NULL ORDER BY rowid'),
    db.prepare(`UPDATE accounts SET customerId=${assignedCustomerId} WHERE customerId IS NULL`),
  ])
}

async function currentAccount(request, db) {
  const token = getCookie(request, sessionCookie)
  if (!token) return null
  return db.prepare(
    'SELECT accounts.*, EXISTS(SELECT 1 FROM password_credentials WHERE account_id=accounts.id) AS password_enabled FROM sessions JOIN accounts ON accounts.id = sessions.account_id WHERE sessions.token_hash = ? AND sessions.expires_at > ?',
  ).bind(await hashToken(token), now()).first()
}

async function session(db, accountId) {
  const token = randomToken()
  const tokenHash = await hashToken(token)
  const expiresAt = now() + sessionAge
  const statement = db.prepare('INSERT INTO sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)')
    .bind(tokenHash, accountId, expiresAt)
  return { statement, tokenHash, expiresAt, header: cookie(sessionCookie, token, sessionAge) }
}

async function allowAttempt(request, db) {
  const bucket = Math.floor(now() / 300)
  const source = request.headers.get('CF-Connecting-IP') ?? 'local'
  const key = await hashToken(source + ':' + bucket)
  const [record] = await db.batch([
    db.prepare('INSERT INTO account_limits (key, bucket, attempts) VALUES (?, ?, 1) ON CONFLICT(key) DO UPDATE SET attempts = attempts + 1 RETURNING attempts').bind(key, bucket),
    db.prepare('DELETE FROM account_limits WHERE bucket < ?').bind(bucket),
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now()),
  ])
  return record.results[0].attempts <= 30
}

async function begin(db, action, url, body) {
  const details = action === 'register' ? profile(body) : null
  if (action === 'register' && !details) return reply({ error: 'Enter a valid name and email address.' }, 400)

  const id = details ? crypto.randomUUID() : null
  const options = details
    ? await generateRegistrationOptions({
        rpName: 'ZenKart', rpID: url.hostname, userName: details.email || details.name,
        userDisplayName: details.name, userID: encoder.encode(id),
        attestationType: 'none', supportedAlgorithmIDs: [-7, -257],
        authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
      })
    : await generateAuthenticationOptions({ rpID: url.hostname, userVerification: 'required' })
  const token = randomToken()
  await db.batch([
    db.prepare('DELETE FROM account_challenges WHERE expires_at <= ?').bind(now()),
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now()),
    db.prepare('INSERT INTO account_challenges (token_hash, action, challenge, account_id, name, email, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(await hashToken(token), action, options.challenge, id, details?.name ?? null, details?.email ?? null, now() + challengeAge),
  ])
  return reply({ options }, 200, { 'Set-Cookie': cookie(challengeCookie, token, challengeAge) })
}

async function finish(request, db, action, url, body) {
  const token = getCookie(request, challengeCookie)
  const clearChallenge = cookie(challengeCookie, '', 0)
  const denied = () => reply({ error: 'The passkey could not be verified. Please try again.' }, 401, { 'Set-Cookie': clearChallenge })
  if (!token || !body || typeof body.id !== 'string') return denied()

  // Consume the challenge in one statement so a response cannot be replayed.
  const challenge = await db.prepare('DELETE FROM account_challenges WHERE token_hash = ? AND action = ? AND expires_at > ? RETURNING challenge, account_id, name, email')
    .bind(await hashToken(token), action, now()).first()
  if (!challenge) return denied()
  const expected = { expectedChallenge: challenge.challenge, expectedOrigin: url.origin, expectedRPID: url.hostname, requireUserVerification: true }

  let account
  let active
  if (action === 'register') {
    let verified
    try { verified = await verifyRegistrationResponse({ ...expected, response: body }) } catch { return denied() }
    if (!verified.verified || !verified.registrationInfo) return denied()
    const { credential } = verified.registrationInfo
    account = { id: challenge.account_id, name: challenge.name, email: challenge.email }
    active = await session(db, account.id)
    const written = await db.batch([
      db.prepare('INSERT INTO accounts (id, name, email, marketing, whatsapp) VALUES (?, ?, ?, ?, ?)').bind(account.id, account.name, account.email, Number(body.optInEmail === true), Number(body.optInWhatsApp === true)),
      db.prepare('INSERT INTO passkeys (id, account_id, public_key, counter) VALUES (?, ?, ?, ?)')
        .bind(credential.id, account.id, Uint8Array.from(credential.publicKey).buffer, credential.counter),
      active.statement,
      ...assignCustomerId(db, account.id),
    ])
    account.customerId = written.at(-1).results[0].customerId
  } else {
    const record = await db.prepare('SELECT passkeys.id, passkeys.public_key, passkeys.counter, accounts.id AS account_id, accounts.name, accounts.email, accounts.customerId FROM passkeys JOIN accounts ON accounts.id = passkeys.account_id WHERE passkeys.id = ?')
      .bind(body.id).first()
    if (!record) return denied()
    let verified
    try {
      verified = await verifyAuthenticationResponse({
        ...expected, response: body,
        credential: { id: record.id, publicKey: new Uint8Array(record.public_key), counter: record.counter },
      })
    } catch { return denied() }
    if (!verified.verified || body.response.userHandle !== btoa(record.account_id).replace(/=+$/, '')) return denied()
    account = { id: record.account_id, name: record.name, email: record.email, customerId: record.customerId }
    active = await session(db, account.id)
    await db.batch([
      db.prepare('UPDATE passkeys SET counter = max(counter, ?) WHERE id = ?').bind(verified.authenticationInfo.newCounter, record.id),
      active.statement,
    ])
  }

  const response = reply({ account: { name: account.name, email: account.email, customerId: account.customerId } })
  response.headers.append('Set-Cookie', clearChallenge)
  response.headers.append('Set-Cookie', active.header)
  return response
}

export async function accountRequest(request, db) {
  try {
    await backfillCustomerIds(db)
    const url = new URL(request.url)
    const route = url.pathname.slice('/api/account/'.length)
    if (route === 'profile' && request.method === 'GET') {
      const account = await currentAccount(request, db)
      return reply({ account: account ? accountDetails(account) : null })
    }
    const commerce = (body) => commerceRequest(route, request.method, body, request, db, { reply, session, currentAccount, allowAttempt, assignCustomerId })
    if (request.method === 'GET' && (['cart','wishlist','addresses','orders'].includes(route) || route.startsWith('orders/'))) return await commerce({})
    if (request.method !== 'POST') return reply({ error: 'Method not allowed.' }, 405)
    if (request.headers.get('Origin') !== url.origin) return reply({ error: 'Request origin rejected.' }, 403)
    if (route === 'logout') {
      const token = getCookie(request, sessionCookie)
      if (token) await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await hashToken(token)).run()
      return reply({ account: null }, 200, { 'Set-Cookie': cookie(sessionCookie, '', 0) })
    }
    const commercePost = ['password/register','password/login','password/change','details','addresses/save','addresses/delete','cart/item','cart/merge','wishlist/item','orders/place','orders/cancel','orders/advance'].includes(route)
    if (!commercePost && !['profile', 'register/options', 'register/verify', 'login/options', 'login/verify'].includes(route)) {
      return reply({ error: 'Account action not found.' }, 404)
    }
    if (!request.headers.get('Content-Type')?.startsWith('application/json')) return reply({ error: 'Expected JSON.' }, 415)
    const reader = request.body?.getReader()
    let raw = ''
    if (reader) {
      const decoder = new TextDecoder()
      let bytes = 0
      for (let part = await reader.read(); !part.done; part = await reader.read()) {
        bytes += part.value.byteLength
        if (bytes > 16000) {
          await reader.cancel()
          return reply({ error: 'Request is too large.' }, 413)
        }
        raw += decoder.decode(part.value, { stream: true })
      }
      raw += decoder.decode()
    }
    let body
    try { body = JSON.parse(raw) } catch { return reply({ error: 'Invalid request.' }, 400) }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return reply({ error: 'Expected a JSON object.' }, 400)
    if (commercePost) return await commerce(body)
    if (route === 'profile') {
      const account = await currentAccount(request, db)
      if (!account) return reply({ error: 'Sign in to update your profile.' }, 401)
      const details = profile(body)
      if (!details) return reply({ error: 'Enter a valid name and email address.' }, 400)
      if (account.password_enabled) return reply({ error: 'Use My Profile to update your account.' }, 409)
      await db.prepare('UPDATE accounts SET name = ?, email = ? WHERE id = ?').bind(details.name, details.email, account.id).run()
      return reply({ account: { ...details, customerId: account.customerId } })
    }
    if (!(await allowAttempt(request, db))) return reply({ error: 'Too many attempts. Try again in a few minutes.' }, 429)
    const [action, step] = route.split('/')
    return step === 'options' ? await begin(db, action, url, body) : await finish(request, db, action, url, body)
  } catch (error) {
    console.error('ZenKart account request failed', error?.name)
    return reply({ error: 'The account service is temporarily unavailable.' }, 503)
  }
}
