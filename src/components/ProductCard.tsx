import { ArrowUpRight, Heart, Star } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatPrice, type Product } from '../data/products'
import { productParameters, trackEvent } from '../services/analytics'
import Media from './Media'

export type WishlistProps = {
  wishlist: string[]
  toggleWishlist: (product: Product) => void
}

export function ProductPrice({ product }: { product: Product }) {
  return <div className="prices"><strong>{formatPrice(product.price)}</strong>{product.originalPrice && <del>{formatPrice(product.originalPrice)}</del>}</div>
}

export function ProductRating({ rating }: { rating: number }) {
  return <span className="rating" aria-label={`Sample rating ${rating} out of 5`}><Star size={13} fill="currentColor" aria-hidden="true" />{rating.toFixed(1)}</span>
}

// Links share the product route and tracking event across every product list.
export function ProductLink({ product, children, className }: { product: Product; children: React.ReactNode; className?: string }) {
  return <Link className={className} to={`/product/${product.id}`} onClick={() => trackEvent('select_item', productParameters(product))}>{children}</Link>
}

export default function ProductCard({ product, wishlist, toggleWishlist }: WishlistProps & { product: Product }) {
  const saved = wishlist.includes(product.id)
  const discount = product.originalPrice && Math.round((1 - product.price / product.originalPrice) * 100)
  return (
    <article className="product-card">
      <div className="product-media">
        <ProductLink product={product} className="product-image-link"><Media image={product.image} alt={product.name} loading="lazy" /></ProductLink>
        {Boolean(discount) && <span className="discount">−{discount}%</span>}
        <button type="button" className="icon-button wishlist-button" aria-label={`${saved ? 'Remove from' : 'Add to'} wishlist: ${product.name}`} aria-pressed={saved} onClick={() => toggleWishlist(product)}>
          <Heart size={17} fill={saved ? 'currentColor' : 'none'} />
        </button>
      </div>
      <div className="product-copy">
        <div className="product-meta"><span>{product.category}</span>{product.rating && <ProductRating rating={product.rating} />}</div>
        <h3><ProductLink product={product}>{product.name}</ProductLink></h3>
        <ProductPrice product={product} />
        <ProductLink product={product} className="product-action">View Product <ArrowUpRight size={15} aria-hidden="true" /></ProductLink>
      </div>
    </article>
  )
}
