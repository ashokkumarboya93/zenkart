import { ArrowLeft, ArrowUpRight, Check, Heart, ShoppingBag } from '../components/Icons.jsx'
import { useEffect } from 'react'
import { Link } from '../navigation.jsx'
import { Gallery, RecentlyViewed, recommendations, useDecisions } from '../components/Discovery.jsx'
import ProductGrid from '../components/ProductGrid.jsx'
import { ProductPrice, ProductRating } from '../components/ProductCard.jsx'
import { products, productResolverData, salesforceProduct } from '../data/products.js'
import { productParameters, trackEvent, trackSalesforceAction } from '../services/analytics.js'

export default function ProductDetails({ id, tracking, buyNow, wishlist, toggleWishlist, bag, toggleBag, bagBusy, bagError }) {
  const product = products.find((item) => item.id === id)
  const decisions = useDecisions(tracking && Boolean(product), id)
  useEffect(() => {
    if (!product) return
    const event = productParameters(product)
    trackEvent('view_item', event)
  }, [product])

  if (!product) return (
    <main id="main-content" className="shell interior">
      <div className="empty-state"><h1>Product unavailable</h1><Link className="button button-primary" to="/explore">Explore Products</Link></div>
    </main>
  )

  const saved = wishlist.includes(product.id)
  const related = recommendations(decisions?.pdp_related_products, products.filter((item) => item.id !== product.id && item.category === product.category).slice(0, 4), id)
  const inBag = bag.includes(product.id)
  function trackAffiliateClick(item) {
    const event = productParameters(item)
    trackEvent('affiliate_click', event)
    trackSalesforceAction('Affiliate Click', { ...salesforceProduct(item), retailer: item.retailer })
  }

  return (
    <main id="main-content" className="shell interior product-detail" {...productResolverData(product)}>
      <Link to="/explore" className="back-link"><ArrowLeft size={17} /> Explore Products</Link>
      <div className="detail-grid">
        <Gallery product={product} />
        <section>
          <div className="detail-meta"><Link to={`/explore?category=${product.category}`}>{product.category}</Link>{product.rating && <ProductRating rating={product.rating} />}</div>
          <h1>{product.name}</h1>
          <ProductPrice product={product} />
          <p className="detail-description">{product.description}</p>
          <h2>Product highlights</h2>
          <ul className="highlights">{product.highlights.map((highlight) => <li key={highlight}><Check size={16} aria-hidden="true" />{highlight}</li>)}</ul>
          <p className="retailer">Retailer <strong>{product.retailer}</strong></p>
          <div className="detail-actions">
            <button className="button button-primary" disabled={bagBusy} onClick={() => buyNow(product)}>Buy Now</button>
            <button className="button button-secondary" type="button" data-sf-action={saved ? 'wishlistRemove' : 'wishlistAdd'} aria-pressed={saved} onClick={() => toggleWishlist(product)}>
              <Heart size={18} fill={saved ? 'currentColor' : 'none'} />{saved ? 'Wishlisted' : 'Wishlist'}
            </button>
            <button className="button button-secondary" type="button" disabled={bagBusy} data-sf-action={inBag ? 'bagRemove' : 'bagAdd'} aria-pressed={inBag} onClick={() => toggleBag(product)}>
              <ShoppingBag size={18} fill={inBag ? 'currentColor' : 'none'} />{inBag ? 'Remove from Bag' : 'Add to Bag'}
            </button>
          </div>
          <p className="detail-disclosure"><a className="quiet-link" data-sf-action="affiliateClick" href={product.affiliateUrl} target="_blank" rel="noopener noreferrer sponsored" onClick={() => trackAffiliateClick(product)}>Buy at Store <ArrowUpRight size={16} /></a> You will be redirected to an external retailer.</p>
          {bagError && <p className="account-error" role="alert">{bagError}</p>}
          <p className="detail-disclosure">Sample prices and ratings. Check the retailer for current pricing and availability.</p>
          <p className="detail-disclosure">Some links may earn ZenKart a commission at no additional cost to you.</p>
        </section>
      </div>
      {related.length > 0 && (
        <section id="pdp-related-products" data-content-zone="pdp_related_products" className="home-section" aria-labelledby="related-title">
          <div className="section-heading"><h2 id="related-title">You May Also Like</h2></div>
          <ProductGrid products={related} listName="Related products" wishlist={wishlist} toggleWishlist={toggleWishlist} related />
        </section>
      )}
      <RecentlyViewed current={id} wishlist={wishlist} toggleWishlist={toggleWishlist} />
    </main>
  )
}
