import { useEffect, useState } from 'react'
import { accountRequest } from './accountApi.js'

export function useSession() {
  const [account, setAccount] = useState(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    accountRequest('profile').then(result => { if (active) setAccount(result.account) })
      .catch(error => { if (active) setError(error.message) })
      .finally(() => { if (active) setReady(true) })
    return () => { active = false }
  }, [])
  return { account, setAccount, ready, error }
}

export function authPath(path, next) {
  return path + (next ? (path.includes('?') ? '&' : '?') + 'next=' + encodeURIComponent(next) : '')
}

export function accountDestination(value) {
  if (value === 'checkout') return '/checkout'
  if (['/', '/explore', '/explore?saved=wishlist', '/explore?saved=bag', '/checkout', '/orders', '/account'].includes(value)) return value
  if (/^\/(product\/[a-z0-9-]+|orders\/[0-9a-f-]{36})$/i.test(value ?? '')) return value
  return ''
}
