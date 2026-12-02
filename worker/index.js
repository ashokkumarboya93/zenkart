import { assets } from './assets.js'
import { accountRequest } from './account.js'

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url)
    if (pathname.startsWith('/api/account/')) return accountRequest(request, env.DB)

    if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method not allowed', { status: 405 })
    const path = pathname === '/' ? '/index.html' : pathname
    const asset = assets.get(path)
    if (!asset) return new Response('Not found', { status: 404 })

    const [type, base64] = asset
    const headers = {
      'Content-Type': type,
      'Cache-Control': path.startsWith('/assets/') || type === 'font/woff2'
        ? 'public, max-age=31536000, immutable'
        : 'public, max-age=0, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
    }
    if (path === '/index.html') {
      headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
      headers['Content-Security-Policy'] = "frame-ancestors 'none'; base-uri 'none'; object-src 'none'"
    }
    const body = request.method === 'HEAD' ? null
      : typeof Uint8Array.fromBase64 === 'function' ? Uint8Array.fromBase64(base64)
      : Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))
    return new Response(body, { headers })
  },
}
