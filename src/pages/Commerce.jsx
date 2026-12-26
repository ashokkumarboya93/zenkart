import { useEffect, useRef, useState } from 'react'
import { Link, navigate } from '../navigation.jsx'
import { formatPrice, products, salesforceProduct } from '../data/products.js'
import { accountRequest } from '../services/accountApi.js'
import { analyticsItem, trackEvent, trackSalesforceAction, trackSalesforceOrder, trackChannelChoices, trackOrderStatus } from '../services/analytics.js'
import { ChannelPreferences, AddressForm, AddressText, Feedback, useAddresses } from './Profile.jsx'

const cartItems = cart => products.flatMap(product => cart[product.id] ? [{ ...product, quantity: cart[product.id] }] : [])
const itemTotal = items => items.reduce((total, item) => total + Math.round(item.price * 100) * item.quantity, 0) / 100
const bagUrl = '/explore?saved=bag'

function CommercePage({ title, action, children, ...props }) {
  return <main id="main-content" className="shell interior commerce-page" {...props}>
    <div className="commerce-heading"><h1>{title}</h1>{action}</div>
    {children}
  </main>
}

function Items({ items, shopping }) {
  return <ul className="commerce-items">
    {items.map(item => {
      const id = item.productId ?? item.id
      return <li key={id} className="commerce-item">
        <div>
          <Link to={'/product/' + id}>{item.name}</Link>
          <p>{formatPrice(item.price)} each{!shopping && ' · Qty ' + item.quantity}</p>
          {shopping && <div className="commerce-actions">
            <button className="button button-secondary" type="button" disabled={shopping.busy || item.quantity <= 1} aria-label={'Decrease quantity of ' + item.name} onClick={() => shopping.change(item, item.quantity - 1)}>−</button>
            <span aria-label="Quantity">{item.quantity}</span>
            <button className="button button-secondary" type="button" disabled={shopping.busy || item.quantity >= 99} aria-label={'Increase quantity of ' + item.name} onClick={() => shopping.change(item, item.quantity + 1)}>+</button>
            <button className="button button-secondary" type="button" disabled={shopping.busy} aria-label={'Remove ' + item.name} data-sf-action="bagRemove" onClick={() => shopping.change(item, 0)}>Remove</button>
          </div>}
        </div>
        <strong>{formatPrice(item.price * item.quantity)}</strong>
      </li>
    })}
  </ul>
}

function Totals({ total }) {
  return <dl className="commerce-totals">
    <div><dt>Subtotal</dt><dd>{formatPrice(total)}</dd></div>
    <div><dt>Total</dt><dd>{formatPrice(total)}</dd></div>
  </dl>
}

export function Cart({ shopping }) {
  const items = cartItems(shopping.cart)
  return <CommercePage title="Shopping Bag" action={<Link className="button button-secondary" to="/explore">Continue browsing</Link>}
    data-sf-bag-items={JSON.stringify(items.map(item => ({ ...salesforceProduct(item), quantity: item.quantity })))}>
    <Feedback error={shopping.error} />
    {shopping.busy && !items.length ? <p role="status">Loading your bag…</p> : items.length === 0
      ? <p>Your shopping bag is empty.</p>
      : <div className="commerce-grid">
        <section className="commerce-panel"><h2>Items</h2><Items items={items} shopping={shopping} /></section>
        <section className="commerce-panel"><h2>Order summary</h2><Totals total={itemTotal(items)} />
          <Link className="button button-primary" to="/checkout">Checkout</Link>
        </section>
      </div>}
  </CommercePage>
}

export function Checkout({ shopping, session }) {
  if (shopping.busy && !shopping.signedIn) return <CommercePage title="Checkout"><p role="status">Loading checkout…</p></CommercePage>
  if (!shopping.signedIn) return <CommercePage title="Checkout"><Link className="button button-primary" to="/login?next=checkout">Sign in to checkout</Link></CommercePage>
  return <CheckoutForm shopping={shopping} session={session} />
}

function CheckoutForm({ shopping, session }) {
  const [preferences,setPreferences] = useState(() => ({optInEmail:session.account.optInEmail,optInWhatsApp:session.account.optInWhatsApp}))
  const items = cartItems(shopping.cart)
  const total = itemTotal(items)
  const { addresses, setAddresses, error: addressError } = useAddresses()
  const [selected, setSelected] = useState('')
  const [adding, setAdding] = useState(false)
  const [placing, setPlacing] = useState(false)
  const [error, setError] = useState('')
  const requestId = useRef(null)
  const started = useRef(false)
  const addressId = selected || addresses?.[0]?.id

  useEffect(() => {
    if (!items.length || started.current) return
    started.current = true
    trackSalesforceAction('Begin Checkout', { currency: 'INR', price: total })
  }, [items.length, total])

  async function place() {
    if (!requestId.current) requestId.current = crypto.randomUUID()
    setPlacing(true)
    setError('')
    try {
      const { order, created, cartId } = await accountRequest('orders/place', {
        ...preferences, requestId: requestId.current, addressId, cart: shopping.cart, expectedTotal: Math.round(total * 100),
      })
      if (created === true) {
        const account = {...session.account,...preferences}
        session.setAccount(account)
        await trackChannelChoices(account, session.account)
        shopping.clear()
        trackSalesforceOrder(order, cartId)
        trackEvent('purchase', { transaction_id: order.id, currency: 'INR', value: order.total,
          items: order.items.map(item => ({ ...analyticsItem({ ...item, id: item.productId }), quantity: item.quantity })) })
      } else shopping.reload()
      navigate('/orders/' + order.id, { replace: true })
    } catch (error) { setError(error.message) }
    finally { setPlacing(false) }
  }

  return <CommercePage title="Checkout" action={<Link className="button button-secondary" to={bagUrl}>Back to shopping bag</Link>}>
    <Feedback error={error || addressError || shopping.error} />
    {!items.length ? <p role="status">{shopping.busy ? 'Loading your bag…' : 'Your shopping bag is empty.'}</p>
      : <div className="commerce-grid">
        <section className="commerce-panel">
          <h2>Delivery address</h2>
          {!addresses && !addressError && <p role="status">Loading addresses…</p>}
          {addresses?.length === 0 && <p>Add a delivery address to place your order.</p>}
          {addresses?.map(address => <div className="commerce-address" key={address.id}>
            <label className="commerce-option"><input name="deliveryAddress" type="radio" checked={addressId === address.id} onChange={() => setSelected(address.id)} disabled={placing} /> {address.label}</label>
            <AddressText address={address} />
          </div>)}
          {adding ? <AddressForm onCancel={() => setAdding(false)} onSave={address => {
            setAddresses(current => [...current, address])
            setSelected(address.id)
            setAdding(false)
          }} /> : addresses && <button type="button" className="button button-secondary" disabled={placing} onClick={() => setAdding(true)}>Add delivery address</button>}
        </section>
        <section className="commerce-panel">
          <h2>Order summary</h2><Items items={items} /><Totals total={total} />
          <ChannelPreferences account={session.account} onChange={(key,value) => setPreferences(previous => ({...previous,[key]:value}))} />
          <p>No online payment is collected at checkout.</p>
          <button type="button" className="button button-primary" disabled={!addressId || placing || adding || shopping.busy} onClick={place}>{placing ? 'Placing order…' : 'Place Order'}</button>
        </section>
      </div>}
  </CommercePage>
}

const orderDate = order => new Date(order.createdAt).toLocaleString()
const nextStatus = { Confirmed:'Processing', Processing:'Shipped', Shipped:'Delivered' }

export function Orders({ id }) {
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [needsLogin, setNeedsLogin] = useState(false)
  const [pending, setPending] = useState(false)
  useEffect(() => {
    let active = true
    accountRequest(id ? 'orders/' + encodeURIComponent(id) : 'orders')
      .then(result => { if (active) setResult(result) })
      .catch(error => { if (active) { setNeedsLogin(error.status === 401); setError(error.message) } })
    return () => { active = false }
  }, [id])

  async function change(order, advance) {
    if (!advance && !window.confirm('Cancel this order?')) return
    setPending(true)
    setError('')
    try {
      const response = await accountRequest(advance ? 'orders/advance' : 'orders/cancel', { id:order.id,status:order.status })
      setResult(current => id ? response : {orders:current.orders.map(item => item.id === order.id ? response.order : item)})
      trackOrderStatus(response.order,response.order.status)
    } catch (error) { setError(error.message) }
    finally { setPending(false) }
  }

  function controls(order) {
    return <div className="commerce-actions">
      {nextStatus[order.status] && <button className="button button-secondary" disabled={pending} onClick={() => change(order,true)}>Demo: Mark {nextStatus[order.status]}</button>}
      {['Confirmed','Processing'].includes(order.status) && <button className="button button-secondary" disabled={pending} onClick={() => change(order,false)}>Cancel order</button>}
    </div>
  }
  const order = result?.order
  return <CommercePage title={id ? 'Order details' : 'My Orders'} action={<Link className="button button-secondary" to={id ? '/orders' : '/account'}>{id ? 'My Orders' : 'My Profile'}</Link>}>
    <Feedback error={error} />
    {needsLogin && <Link className="button button-primary" to="/login">Sign in</Link>}
    {!result && !error && <p role="status">Loading orders…</p>}
    {result?.orders?.length === 0 && <p>You haven’t placed any orders yet.</p>}
    {result?.orders?.length > 0 && <section className="commerce-panel">
      <ul className="commerce-items">{result.orders.map(order => <li key={order.id} className="commerce-item">
        <div><Link to={'/orders/' + order.id}>Order {order.id}</Link><p>{orderDate(order)} · {order.items.reduce((sum, item) => sum + item.quantity, 0)} items</p></div>
        <div><strong>{formatPrice(order.total)}</strong><p>{order.status}</p>{controls(order)}</div>
      </li>)}</ul>
    </section>}
    {order && <div className="commerce-grid">
      <section className="commerce-panel"><h2>Products</h2><Items items={order.items} /><Totals total={order.total} /></section>
      <section className="commerce-panel">
        <h2>Order tracking</h2>
        <p className="commerce-order-id"><strong>Order ID</strong><br />{order.id}</p>
        <p>{orderDate(order)}</p>
        <p role="status"><strong>{order.status}</strong></p>
        <h3>Delivery address</h3><AddressText address={order.address} />
        {controls(order)}
      </section>
    </div>}
  </CommercePage>
}
