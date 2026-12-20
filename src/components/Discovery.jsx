import { useEffect, useRef, useState } from 'react'
import { products } from '../data/products.js'
import { fetchSalesforceDecisions } from '../services/analytics.js'
import ProductGrid from './ProductGrid.jsx'
import Media from './Media.jsx'

const catalogue = new Map(products.map(item => [item.id, item]))
const historyKey = 'zenkart-recently-viewed'

export function useDecisions(tracking, productId) {
  const [content, setContent] = useState(null)
  useEffect(() => {
    setContent(null)
    if (!tracking) return
    let active = true
    const zones = productId ? ['pdp_related_products'] : ['home_hero_banner', 'home_featured_products']
    fetchSalesforceDecisions(zones).then(value => { if (active) setContent(value) })
    return () => { active = false }
  }, [tracking, productId])
  return tracking ? content : null
}

export function recommendations(ids, fallback, exclude) {
  const selected = [...new Set(ids)].filter(id => id !== exclude).map(id => catalogue.get(id))
    .filter(item => item && item.available !== false).slice(0, 4)
  return selected.length ? selected : fallback
}

export function RecentlyViewed({ current, ...props }) {
  const [items] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(historyKey))
      return recommendations(Array.isArray(saved) ? saved : [], [], current)
    } catch { return [] }
  })
  useEffect(() => {
    if (!catalogue.has(current)) return
    try { localStorage.setItem(historyKey, JSON.stringify([current, ...items.map(item => item.id)].slice(0, 4))) }
    catch { /* Browsing still works with storage disabled. */ }
  }, [current, items])
  return items.length ? <section className="home-section">
    <div className="section-heading"><h2>Recently Viewed</h2></div>
    <ProductGrid products={items} listName="Recently Viewed" {...props} />
  </section> : null
}

export function Gallery({ product }) {
  const dialog = useRef(null)
  const [index, select] = useState(0)
  const images = [...new Set([product.image, ...(product.images || [])])]
  // A detail crop gives single-photo products a second view without implying another angle.
  const single = images.length === 1
  const options = single ? [product.image, product.image] : images
  const zoom = single && index === 1
  const views = <div className="views">
    {options.map((image, i) => <button key={i} className={single && i ? "crop" : ""}
      aria-label={single ? (i ? "Detail crop" : "Full image") : "View image " + (i + 1)}
      aria-pressed={index === i} onClick={() => select(i)}><Media image={image} alt="" /></button>)}
  </div>
  return <div className="gallery">
    <button className={zoom ? "detail-image crop" : "detail-image"} aria-label="Enlarge product image" onClick={() => dialog.current.showModal()}>
      <Media image={options[index]} alt={product.name} /><span aria-hidden="true">＋</span>
    </button>
    {views}
    <dialog ref={dialog} aria-label={product.name} onClick={event => {
      if (event.target === dialog.current) dialog.current.close()
    }}>
      <button className="button button-secondary" onClick={() => dialog.current.close()}>Close</button>
      <div className={zoom ? "large-view crop" : "large-view"}><Media image={options[index]} alt={product.name} /></div>
      {views}
    </dialog>
  </div>
}

export function CardSkeletons() {
  return <div role="status" aria-label="Loading products" className="product-grid">
    {[1, 2, 3, 4].map(i => <div key={i} className="card-placeholder" />)}
  </div>
}
