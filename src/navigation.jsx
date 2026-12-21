import { createContext, useContext, useEffect, useState } from 'react'

export const orderRoute = /^\/orders\/([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i

const LocationContext = createContext(null)

function readLocation(key) {
  const fragment = window.location.hash.slice(1) || '/'
  const queryIndex = fragment.indexOf('?')
  const pathname = queryIndex === -1 ? fragment : fragment.slice(0, queryIndex)
  return {
    pathname: pathname.replace(/\/+$/, '') || '/',
    search: queryIndex === -1 ? '' : fragment.slice(queryIndex),
    key,
  }
}

// Native browser history handles deep links and Back/Forward.
export function Navigation({ children }) {
  const [location, setLocation] = useState(() => readLocation(0))
  useEffect(() => {
    const update = () => setLocation((previous) => readLocation(previous.key + 1))
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  return <LocationContext.Provider value={location}>{children}</LocationContext.Provider>
}

export function useLocation() {
  return useContext(LocationContext)
}

export function navigate(to, { replace = false } = {}) {
  const hash = '#' + to
  if (window.location.hash === hash) {
    // Clicking the same section link can scroll back to it.
    window.dispatchEvent(new Event('hashchange'))
  } else if (replace) {
    window.location.replace(hash)
  } else {
    window.location.hash = hash
  }
}

export function useSearchParams() {
  const { pathname, search } = useLocation()
  return [new URLSearchParams(search), (params) => {
    const query = params.toString()
    navigate(query ? pathname + '?' + query : pathname)
  }]
}

export function Link({ to, onClick, ...props }) {
  const href = '#' + to
  return <a {...props} href={href} onClick={(event) => {
    onClick?.(event)
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if (window.location.hash === href) {
      event.preventDefault()
      navigate(to)
    }
  }} />
}
