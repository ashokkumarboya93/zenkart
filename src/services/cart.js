import { useEffect, useRef, useState } from 'react'
import { accountRequest } from './accountApi.js'
import { trackSalesforceAction, trackSalesforceBag } from './analytics.js'

export function useCart(signedIn) {
  const [cart, setCart] = useState({})
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const revision = useRef(0)
  const changing = useRef(false)

  async function reload() {
    const version = revision.current
    setBusy(true)
    setError('')
    try {
      const result = await accountRequest('cart')
      if (revision.current === version) { setCart(result.cart); setLoaded(true) }
    } catch (error) {
      if (revision.current === version) setError(error.message)
    } finally {
      if (revision.current === version) setBusy(false)
    }
  }

  useEffect(() => {
    if (signedIn) reload()
    else {
      setCart({})
      setLoaded(false)
      setError('')
      setBusy(false)
    }
    return () => { revision.current++ }
  }, [signedIn])

  async function change(product, quantity) {
    if (!signedIn || busy || changing.current || quantity < 0 || quantity > 99) return
    const previous = cart[product.id] ?? 0
    if (quantity === previous) return
    const version = revision.current
    changing.current = true
    setBusy(true)
    setError('')
    try {
      const { cart: updated } = await accountRequest('cart/item', { productId: product.id, quantity })
      if (version !== revision.current) return
      setCart(updated)
      if (!previous || !quantity) trackSalesforceBag(product, Boolean(quantity), quantity || previous)
      else trackSalesforceAction('Bag Quantity Updated', { productId: product.id, quantity })
      return true
    } catch (error) {
      if (version === revision.current) setError(error.message)
    } finally {
      changing.current = false
      if (version === revision.current) setBusy(false)
    }
  }

  return { loaded, cart: signedIn ? cart : {}, signedIn, busy, error, change, reload, clear: () => setCart({}) }
}
