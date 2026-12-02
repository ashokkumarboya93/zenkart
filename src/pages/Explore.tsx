import { ChevronDown, Heart, Search, ShoppingBag } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { WishlistProps } from '../components/ProductCard'
import ProductGrid from '../components/ProductGrid'
import { categories } from '../data/categories'
import { products } from '../data/products'
import { trackEvent } from '../services/analytics'
import { personalization } from '../services/personalization'

const sorts = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'rating', label: 'Highest Rated' },
]

export default function Explore({ bag, ...wishlistProps }: WishlistProps & { bag: string[] }) {
  const [params, setParams] = useSearchParams()
  const searchInput = useRef<HTMLInputElement>(null)
  const category = categories.find(({ name }) => name === params.get('category'))?.name ?? 'All'
  const sort = sorts.find(({ value }) => value === params.get('sort'))?.value ?? 'featured'
  const [query, setQuery] = useState('')
  const trimmedQuery = query.trim().toLowerCase()
  const saved = params.get('saved')
  const everyday = params.get('collection') === 'everyday'
  const focusSearch = params.get('focus') === 'search'
  const title = saved === 'wishlist' ? 'Your Wishlist' : saved === 'bag' ? 'Your Shopping Bag'
    : everyday ? 'Everyday Collection' : 'Explore Products'
  const subtitle = saved === 'wishlist' ? 'Find the products you’ve saved for later.'
    : saved === 'bag' ? 'Keep your shortlist together and shop each item at its retailer.'
    : everyday ? 'Explore everyday finds under ₹5,000.' : 'Find products that match your style and budget.'

  // Filter and sort copies of the catalogue so featured order stays intact.
  const matches = products.filter((product) => {
    if (saved === 'wishlist' && !wishlistProps.wishlist.includes(product.id)) return false
    if (saved === 'bag' && !bag.includes(product.id)) return false
    if (everyday && product.price >= 5000) return false
    const matchesCategory = category === 'All' || product.category === category
    const searchable = (product.name + ' ' + product.category).toLowerCase()
    return matchesCategory && trimmedQuery.split(/\s+/).every((word) => searchable.includes(word))
  })
  if (sort === 'price-asc') matches.sort((a, b) => a.price - b.price)
  if (sort === 'price-desc') matches.sort((a, b) => b.price - a.price)
  if (sort === 'rating') matches.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))

  useEffect(() => {
    setQuery('')
  }, [saved, everyday])

  useEffect(() => {
    if (focusSearch) searchInput.current?.focus({ preventScroll: true })
  }, [focusSearch])

  useEffect(() => {
    if (category === 'All') return
    trackEvent('select_category', { category })
    personalization.trackCategoryView({ category })
  }, [category])

  const resultCount = matches.length
  const lastSearch = useRef('')
  useEffect(() => {
    if (!trimmedQuery) {
      lastSearch.current = ''
      return
    }
    // Send result counts only. Free-text input may contain personal information.
    const timer = window.setTimeout(() => {
      if (lastSearch.current === trimmedQuery) return
      lastSearch.current = trimmedQuery
      const event = { result_count: resultCount }
      trackEvent('search', event)
      personalization.trackSearch(event)
    }, 450)
    return () => window.clearTimeout(timer)
  }, [trimmedQuery, resultCount])

  function updateFilter(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next)
  }

  function clearFilters() {
    const next = new URLSearchParams(params)
    for (const key of ['category', 'sort', 'focus']) next.delete(key)
    setQuery('')
    setParams(next)
  }

  return (
    <main id="main-content" className="shell interior explore">
      <header className="page-heading"><h1>{title}</h1><p>{subtitle}</p></header>
      <div className="explore-controls">
        <form className="search-box" role="search" onSubmit={(event) => event.preventDefault()}>
          <Search size={19} aria-hidden="true" />
          <input ref={searchInput} type="search" aria-label="Search products by name or category" placeholder="Search products or categories" value={query} maxLength={100}
            onChange={(event) => setQuery(event.target.value)} />
        </form>
        <div className="sort-box">
          <label htmlFor="sort">Sort by</label>
          <select id="sort" value={sort} onChange={(event) => updateFilter('sort', event.target.value === 'featured' ? '' : event.target.value)}>
            {sorts.map(({ value, label }) => <option value={value} key={value}>{label}</option>)}
          </select>
          <ChevronDown size={16} aria-hidden="true" />
        </div>
      </div>
      <div className="filter-row" role="group" aria-label="Filter by category">
        {['All', ...categories.map(({ name }) => name)].map((name) => (
          <button key={name} type="button" aria-pressed={category === name} onClick={() => updateFilter('category', name === 'All' ? '' : name)}>{name}</button>
        ))}
      </div>
      <p className="result-count" role="status">{resultCount} {resultCount === 1 ? 'product' : 'products'}</p>
      {matches.length > 0 ? <ProductGrid products={matches} listName={title} {...wishlistProps} /> : (
        <section className="empty-state">
          {saved === 'wishlist' ? <Heart /> : saved === 'bag' ? <ShoppingBag /> : <Search />}
          <h2>{query || category !== 'All' ? 'No products match your filters' : 'Your list is empty'}</h2>
          <p>{query || category !== 'All' ? 'Try another search or choose a different category.' : 'Explore the catalogue to find something worth saving.'}</p>
          {query || category !== 'All'
            ? <button className="button button-secondary" type="button" onClick={clearFilters}>Clear filters</button>
            : <Link className="button button-primary" to="/explore">Explore Products</Link>}
        </section>
      )}
    </main>
  )
}
