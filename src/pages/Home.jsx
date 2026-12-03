import { ArrowDown, ArrowRight, ArrowUpRight } from '../components/Icons.jsx'
import { useEffect } from 'react'
import { Link } from '../navigation.jsx'
import Media from '../components/Media.jsx'
import { ProductLink, ProductPrice } from '../components/ProductCard.jsx'
import ProductGrid from '../components/ProductGrid.jsx'
import { categories } from '../data/categories.js'
import { products } from '../data/products.js'
import { analyticsItem, trackEvent } from '../services/analytics.js'

const featured = products.filter((product) => product.featured)
const trending = products.filter((product) => product.trending)

export default function Home(wishlistProps) {
  useEffect(() => {
    trackEvent('view_item_list', { item_list_name: 'Trending', items: trending.map(analyticsItem) })
  }, [])

  return (
    <main id="main-content" className="shell home">
      {/* Hero */}
      <section id="home-hero-banner" data-content-zone="home_hero_banner" className="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <h1 id="hero-title">
            <span>Discover <br className="hero-break" />Better.</span>{' '}
            <span className="hero-secondary-line">Shop Smarter.</span>
          </h1>
          <p>Explore thoughtfully selected products, discover trending finds and find something worth adding to your everyday life.</p>
          <div className="hero-actions">
            <Link className="button button-primary" to="/explore">Explore Collection <ArrowRight size={17} aria-hidden="true" /></Link>
            <Link className="hero-trending" to="/?section=trending">Discover Trending <ArrowDown size={16} aria-hidden="true" /></Link>
          </div>
        </div>
        <Link className="hero-feature" to="/explore?category=Watches" aria-label="Explore Watches">
          <div className="hero-media">
            <Media image="hero-watches" alt="Steel wristwatch resting diagonally on grooved graphite" fetchPriority="high" />
          </div>
          <span className="hero-feature-caption">
            Explore Watches
            <span className="hero-feature-icon"><ArrowUpRight size={19} aria-hidden="true" /></span>
          </span>
        </Link>
      </section>

      {/* Featured and trending catalogue lists */}
      <section id="home-featured-products" data-content-zone="home_featured_products" className="home-section" aria-labelledby="featured-title">
        <div className="section-heading">
          <div><h2 id="featured-title">Selected For You</h2><p>Discover products worth exploring.</p></div>
          <Link className="quiet-link" to="/explore">Shop the edit <ArrowUpRight size={17} aria-hidden="true" /></Link>
        </div>
        <ProductGrid products={featured} listName="Featured" {...wishlistProps} />
      </section>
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
