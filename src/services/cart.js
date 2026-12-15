import { useEffect, useRef, useState } from 'react'
import { products } from '../data/products.js'
import { accountRequest } from './accountApi.js'
import { trackSalesforceAction, trackSalesforceBag } from './analytics.js'

function guestCart() {
  try {
    const saved = JSON.parse(localStorage.getItem('zenkart-shop-cart') ?? localStorage.getItem('zenkart-bag') ?? '{}')
    return Object.fromEntries((Array.isArray(saved) ? saved.map(id => [id,1]) : Object.entries(saved ?? {}))
      .filter(([id,count]) => products.some(product => product.id === id) && Number.isInteger(count) && count > 0 && count <= 99))
  } catch { return {} }
}

function saveGuest(cart) {
  try {
    localStorage.setItem('zenkart-shop-cart', JSON.stringify(cart))
    localStorage.removeItem('zenkart-bag')
  } catch { /* Guest changes remain available in this tab. */ }
}

export function useCart() {
  const [cart, setCart] = useState(guestCart)
  const [signedIn, setSignedIn] = useState(false)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const revision = useRef(0)
  const changing = useRef(false)
  useEffect(() => {
    async function load(account) {
      const version = ++revision.current
      setBusy(true)
      setError('')
      try {
        const active = account === undefined ? (await accountRequest('profile')).account : account
        if (version !== revision.current) return
        setSignedIn(Boolean(active))
        const guest = guestCart()
        if (!active) { setCart(guest); return }
        setCart({})
        const merge = Object.keys(guest).length > 0
        const result = merge ? await accountRequest('cart/merge', {items:guest}) : await accountRequest('cart')
        if (version === revision.current) {
          if (merge) saveGuest({})
          setCart(result.cart)
        }
      } catch (e) {
        if (version === revision.current) setError(e.message)
      } finally { if (version === revision.current) setBusy(false) }
    }
    const onAccount = event => load(event.detail)
    window.addEventListener('zenkart:account', onAccount)
    load()
    return () => { revision.current++; window.removeEventListener('zenkart:account',onAccount) }
  }, [])

  async function change(product, quantity) {
    if (busy || changing.current || quantity < 0 || quantity > 99) return
    const previous = cart[product.id] ?? 0
    if (quantity === previous) return
    const version = revision.current
    changing.current = true
    setBusy(true)
    setError('')
    try {
      let next = {...cart}
      if (quantity) next[product.id] = quantity
      else delete next[product.id]
      if (signedIn) next = (await accountRequest('cart/item',{productId:product.id,quantity})).cart
      else saveGuest(next)
      if (version !== revision.current) return
      setCart(next)
      if (!previous || !quantity) trackSalesforceBag(product, Boolean(quantity), quantity || previous)
      else trackSalesforceAction('Bag Quantity Updated',{productId:product.id,quantity})
    } catch (e) {
      if (version === revision.current) setError(e.message)
    } finally {
      changing.current = false
      if (version === revision.current) setBusy(false)
    }
  }
  async function reload() {
    try {
      const result = await accountRequest('cart')
      setCart(result.cart)
    } catch (error) { setError(error.message) }
  }
  return { cart, signedIn, busy, error, change, reload, clear: () => setCart({}) }
}
