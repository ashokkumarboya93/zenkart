import { ArrowLeft, ArrowUpRight, Check, Heart, ShoppingBag } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import Media from '../components/Media'
import { ProductPrice, ProductRating, type WishlistProps } from '../components/ProductCard'
import { products, type Product } from '../data/products'
import { productParameters, trackEvent } from '../services/analytics'
import { personalization } from '../services/personalization'

export default function ProductDetails({ wishlist, toggleWishlist, bag, toggleBag }: WishlistProps & {
  bag: string[]; toggleBag: (product: Product) => void
}) {
  const { id } = useParams()
  const product = products.find((item) => item.id === id)
  useEffect(() => {
    if (!product) return
    const event = productParameters(product)
    trackEvent('view_item', event)
    personalization.trackProductView(event)
  }, [product])

  if (!product) return (
    <main id="main-content" className="shell interior">
      <div className="empty-state"><h1>Product unavailable</h1><Link className="button button-primary" to="/explore">Explore Products</Link></div>
    </main>
  )

  const saved = wishlist.includes(product.id)
  const inBag = bag.includes(product.id)
  function trackAffiliateClick(item: Product) {
    const event = productParameters(item)
    trackEvent('affiliate_click', event)
    personalization.trackAffiliateClick(event)
  }

  return (
    <main id="main-content" className="shell interior product-detail">
      <Link to="/explore" className="back-link"><ArrowLeft size={17} /> Explore Products</Link>
      <div className="detail-grid">
        <div className="detail-image"><Media image={product.image} alt={product.name} /></div>
        <section>
          <div className="detail-meta"><Link to={`/explore?category=${product.category}`}>{product.category}</Link>{product.rating && <ProductRating rating={product.rating} />}</div>
          <h1>{product.name}</h1>
          <ProductPrice product={product} />
          <p className="detail-description">{product.description}</p>
          <h2>Product highlights</h2>
          <ul className="highlights">{product.highlights.map((highlight) => <li key={highlight}><Check size={16} aria-hidden="true" />{highlight}</li>)}</ul>
          <p className="retailer">Retailer <strong>{product.retailer}</strong></p>
          <div className="detail-actions">
            <a className="button button-primary" href={product.affiliateUrl} target="_blank" rel="noopener noreferrer sponsored" onClick={() => trackAffiliateClick(product)}>Buy at Store <ArrowUpRight size={18} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>
            <button className="button button-secondary" type="button" aria-pressed={saved} onClick={() => toggleWishlist(product)}>
              <Heart size={18} fill={saved ? 'currentColor' : 'none'} />{saved ? 'Wishlisted' : 'Wishlist'}
            </button>
            <button className="button button-secondary" type="button" aria-pressed={inBag} onClick={() => toggleBag(product)}>
              <ShoppingBag size={18} fill={inBag ? 'currentColor' : 'none'} />{inBag ? 'Remove from Bag' : 'Save to Bag'}
            </button>
          </div>
          <p className="detail-disclosure">Sample prices and ratings. Check the retailer for current pricing and availability.</p>
          <p className="detail-disclosure">Some links may earn ZenKart a commission at no additional cost to you.</p>
        </section>
      </div>
    </main>
  )
}
