import { Link } from 'react-router-dom'
import Media from './Media'
import { categories } from '../data/categories'

export default function Footer({ onPreferences }: { onPreferences: () => void }) {
  return (
    <footer className="footer">
      <div className="shell">
        <div className="footer-main">
          <div className="footer-brand">
            <Link to="/" className="wordmark" aria-label="ZenKart home"><Media image="wordmark" alt="ZenKart" width="145" height="17" /></Link>
            <p>Thoughtfully selected finds for everyday life.</p>
          </div>
          <div className="footer-group">
            <h2>Explore</h2>
            <Link to="/explore">All products</Link>
            <Link to="/?section=trending">Trending discoveries</Link>
            <Link to="/explore?saved=wishlist">Wishlist</Link>
          </div>
          <div className="footer-group footer-categories">
            <h2>Categories</h2>
            {categories.map(({ name }) => <Link key={name} to={`/explore?category=${name}`}>{name}</Link>)}
          </div>
          <div className="footer-group">
            <h2>ZenKart</h2>
            <Link to="/about">About</Link>
            <Link to="/about?section=contact">Contact</Link>
            <Link to="/about?section=affiliate">Affiliate disclosure</Link>
            <button className="text-button" type="button" onClick={onPreferences}>Analytics preferences</button>
          </div>
        </div>
        <div className="footer-bottom">
          <p>© {new Date().getFullYear()} ZenKart.</p>
          <p>Some links may earn ZenKart a commission at no additional cost to you.</p>
        </div>
      </div>
    </footer>
  )
}
