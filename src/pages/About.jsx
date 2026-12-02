import { Link } from '../navigation.jsx'

export default function About() {
  return (
    <main id="main-content" className="shell interior about">
      <header className="page-heading">
        <h1>About ZenKart</h1>
        <p>Discover better. Shop smarter.</p>
      </header>
      <div className="about-content">
        <section>
          <h2>Find what fits your everyday</h2>
          <p>ZenKart gives you a place to explore products across fashion, tech and everyday essentials. Browse by category, compare product details and save finds as you go.</p>
          <p>When you’re ready to buy, follow the product’s retailer link to check the current price and availability and complete your purchase there.</p>
          <Link className="button button-primary" to="/explore">Explore Products</Link>
        </section>
        <section id="affiliate">
          <h2>Affiliate disclosure</h2>
          <p>Some links may earn ZenKart a commission at no additional cost to you. The current demo uses sample product prices, ratings and retailer links.</p>
        </section>
        <section id="contact">
          <h2>Contact</h2>
          <p>A ZenKart contact address will be listed here when the service launches. For questions about a purchase or return, contact the retailer directly.</p>
        </section>
      </div>
    </main>
  )
}
