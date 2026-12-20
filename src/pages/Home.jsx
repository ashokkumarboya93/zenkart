import Hero from '../components/Hero.jsx'
import { RecentlyViewed, recommendations, useDecisions } from '../components/Discovery.jsx'
import { ArrowRight, ArrowUpRight } from '../components/Icons.jsx'
import { useEffect, useState } from 'react'
import { Link } from '../navigation.jsx'
import Media from '../components/Media.jsx'
import { ProductLink, ProductPrice } from '../components/ProductCard.jsx'
import ProductGrid from '../components/ProductGrid.jsx'
import { categories } from '../data/categories.js'
import { products } from '../data/products.js'
import { analyticsItem, trackEvent } from '../services/analytics.js'

const featured = products.filter((product) => product.featured)
const trending = products.filter((product) => product.trending)

function Arrivals(props) {
  const [category, setCategory] = useState('All')
  const items = category === 'All'
    ? products.filter(item => item.spotlight)
    : products.filter(item => item.newArrival && item.category === category)
  return <section className="home-section arrivals" aria-labelledby="arrivals-title">
    <div className="section-heading">
      <h2 id="arrivals-title">New Arrivals</h2>
      <Link className="quiet-link" to={category === 'All' ? '/explore' : '/explore?category=' + category}>View all</Link>
    </div>
    <div className="departments" role="group" aria-label="Browse arrivals by category">
      {['All', ...categories.map(item => item.name)].map(name =>
        <button key={name} aria-pressed={name === category} onClick={() => setCategory(name)}>{name}</button>)}
    </div>
    <ProductGrid products={items} listName="New Arrivals" {...props} />
  </section>
}

export default function Home({ tracking, ...wishlistProps }) {
  const decisions = useDecisions(tracking)
  useEffect(() => {
    trackEvent('view_item_list', { item_list_name: 'Trending', items: trending.map(analyticsItem) })
  }, [])

  return (
    <main id="main-content" className="shell home">
      <Hero content={decisions?.home_hero_banner} />

      <Arrivals {...wishlistProps} />

      <section id="home-featured-products" data-content-zone="home_featured_products" className="home-section" aria-labelledby="featured-title">
        <div className="section-heading">
          <div><h2 id="featured-title">Curated For You</h2><p>Standout picks from across the store.</p></div>
          <Link className="quiet-link" to="/explore">Shop the edit <ArrowUpRight size={17} aria-hidden="true" /></Link>
        </div>
        <ProductGrid products={recommendations(decisions?.home_featured_products, featured)} listName="Featured" {...wishlistProps} />
      </section>
      <RecentlyViewed {...wishlistProps} />
      <section className="home-section" id="trending" aria-labelledby="trending-title">
        <div className="section-heading"><h2 id="trending-title">Trending Discoveries</h2></div>
        <div className="trending-grid">
          {trending.map((product) => (
            <article className="trending-card" key={product.id}>
              <ProductLink product={product} className="trending-image"><Media image={product.image} alt={product.name} loading="lazy" /></ProductLink>
              <div><p>{product.category}</p><h3><ProductLink product={product}>{product.name}</ProductLink></h3><ProductPrice product={product} /></div>
              <ProductLink product={product} className="trending-open"><ArrowUpRight size={17} /><span className="sr-only">View {product.name}</span></ProductLink>
            </article>
          ))}
        </div>
      </section>
      {/* Category discovery */}
      <section className="home-section" id="categories" aria-labelledby="category-title">
        <div className="section-heading">
          <h2 id="category-title">Explore Categories</h2>
          <Link className="quiet-link" to="/explore">View all <ArrowUpRight size={17} aria-hidden="true" /></Link>
        </div>
        <div className="category-grid">
          {categories.map(({ name, image }) => (
            <Link className="category-card" key={name} to={`/explore?category=${name}`}>
              <div className="category-image"><Media image={image} alt="" loading="lazy" /></div>
              <span>{name}<ArrowUpRight size={16} aria-hidden="true" /></span>
            </Link>
          ))}
        </div>
      </section>

      {/* Editorial collection */}
      <section className="home-section editorial" aria-labelledby="editorial-title">
        <div className="editorial-media"><Media image="editorial" alt="A black everyday backpack" loading="lazy" /></div>
        <div className="editorial-copy">
          <h2 id="editorial-title">Premium Looks.<br />Everyday Prices.</h2>
          <p>Discover carefully selected everyday essentials without spending unnecessarily.</p>
          <Link className="button button-primary" to="/explore?collection=everyday">Explore Collection <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
      </section>

    </main>
  )
}
