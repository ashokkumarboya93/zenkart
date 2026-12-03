import { ArrowUpRight, Heart, Star } from './Icons.jsx'
import { Link } from '../navigation.jsx'
import { formatPrice, productResolverData, salesforceProduct } from '../data/products.js'
import { productParameters, trackEvent, trackSalesforceAction } from '../services/analytics.js'
import Media from './Media.jsx'

export function ProductPrice({ product }) {
  return <div className="prices"><strong>{formatPrice(product.price)}</strong>{product.originalPrice && <del>{formatPrice(product.originalPrice)}</del>}</div>
}

export function ProductRating({ rating }) {
  return <span className="rating" aria-label={`Sample rating ${rating} out of 5`}><Star size={13} fill="currentColor" aria-hidden="true" />{rating.toFixed(1)}</span>
}

// Links share the product route and tracking event across every product list.
export function ProductLink({ product, children, className, related = false }) {
  return <Link className={className} data-sf-action={related ? 'relatedProductClick' : 'productClick'} to={`/product/${product.id}`} onClick={() => {
    trackEvent('select_item', productParameters(product))
    trackSalesforceAction(related ? 'Related Product Click' : 'Product Click', salesforceProduct(product))
  }}>{children}</Link>
}

export default function ProductCard({ product, wishlist, toggleWishlist, related }) {
  const saved = wishlist.includes(product.id)
  const discount = product.originalPrice && Math.round((1 - product.price / product.originalPrice) * 100)
  return (
    <article className="product-card" {...productResolverData(product)}>
      <div className="product-media">
        <ProductLink product={product} related={related} className="product-image-link"><Media image={product.image} alt={product.name} loading="lazy" /></ProductLink>
        {Boolean(discount) && <span className="discount">−{discount}%</span>}
        <button type="button" className="icon-button wishlist-button" data-sf-action={saved ? 'wishlistRemove' : 'wishlistAdd'} aria-label={`${saved ? 'Remove from' : 'Add to'} wishlist: ${product.name}`} aria-pressed={saved} onClick={() => toggleWishlist(product)}>
          <Heart size={17} fill={saved ? 'currentColor' : 'none'} />
        </button>
      </div>
      <div className="product-copy">
        <div className="product-meta"><span>{product.category}</span>{product.rating && <ProductRating rating={product.rating} />}</div>
        <h3><ProductLink product={product} related={related}>{product.name}</ProductLink></h3>
        <ProductPrice product={product} />
      </div>
      <ProductLink product={product} related={related} className="product-action">View Product <ArrowUpRight size={17} aria-hidden="true" /></ProductLink>
    </article>
  )
}
