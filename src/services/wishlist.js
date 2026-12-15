import { useEffect, useRef, useState } from 'react'
import { salesforceProduct } from '../data/products.js'
import { accountRequest } from './accountApi.js'
import { productParameters, trackEvent, trackSalesforceAction } from './analytics.js'

export function useWishlist(signedIn) {
  const [items, setItems] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const revision = useRef(0)
  const saving = useRef(false)

  useEffect(() => {
    const version = ++revision.current
    setItems([])
    setError('')
    setBusy(signedIn)
    if (signedIn) {
      accountRequest('wishlist')
        .then(result => { if (revision.current === version) setItems(result.wishlist) })
        .catch(error => { if (revision.current === version) setError(error.message) })
        .finally(() => { if (revision.current === version) setBusy(false) })
    }
    return () => { revision.current++ }
  }, [signedIn])

  async function toggle(product) {
    if (!signedIn || busy || saving.current) return
    const version = revision.current
    const saved = !items.includes(product.id)
    saving.current = true
    setError('')
    try {
      const result = await accountRequest('wishlist/item', { productId: product.id, saved })
      if (version !== revision.current) return
      setItems(result.wishlist)
      if (!result.changed) return
      if (saved) trackEvent('add_to_wishlist', productParameters(product))
      trackSalesforceAction(saved ? 'Wishlist Add' : 'Wishlist Remove', salesforceProduct(product))
    } catch (error) {
      if (version === revision.current) setError(error.message)
    } finally { saving.current = false }
  }

  return { items: signedIn ? items : [], error, busy, toggle }
}
