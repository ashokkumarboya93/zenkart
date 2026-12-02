import { useEffect } from 'react'
import type { Product } from '../data/products'
import { analyticsItem, trackEvent } from '../services/analytics'
import ProductCard, { type WishlistProps } from './ProductCard'

// One display component keeps cards and list impressions consistent.
export default function ProductGrid({ products, listName, ...wishlistProps }: WishlistProps & { products: Product[]; listName: string }) {
  const ids = products.map((product) => product.id).join(',')
  useEffect(() => {
    if (ids) trackEvent('view_item_list', { item_list_name: listName, items: products.map(analyticsItem) })
  }, [ids, listName])

  return <div className="product-grid">{products.map((product) => <ProductCard key={product.id} product={product} {...wishlistProps} />)}</div>
}
