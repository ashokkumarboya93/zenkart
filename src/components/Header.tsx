import { Heart, Menu, Search, ShoppingBag, UserRound, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Media from './Media'

const navigation = [
  { to: '/', label: 'Home' },
  { to: '/explore', label: 'Explore' },
  { to: '/?section=categories', label: 'Categories' },
  { to: '/about', label: 'About' },
]

// The same routes power the desktop navigation and mobile menu.
export default function Header({ wishlistCount, bagCount }: { wishlistCount: number; bagCount: number }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const categoriesOpen = location.pathname === '/' && new URLSearchParams(location.search).get('section') === 'categories'
  const saved = new URLSearchParams(location.search).get('saved')
  return (
    <header className="site-header">
      <div className="shell header-inner">
        <Link to="/" className="wordmark" aria-label="ZenKart home" onClick={() => setMenuOpen(false)}>
          <Media image="wordmark" alt="ZenKart" width="145" height="17" />
        </Link>
        <nav className={menuOpen ? 'main-nav is-open' : 'main-nav'} id="main-navigation" aria-label="Main navigation">
          {navigation.map(({ to, label }) => {
            const active = label === 'Categories' ? categoriesOpen
              : label === 'Home' ? location.pathname === '/' && !categoriesOpen
              : location.pathname === to && !new URLSearchParams(location.search).has('saved')
            return <Link key={label} to={to} className={active ? 'nav-current' : ''} aria-current={active ? 'page' : undefined} onClick={() => setMenuOpen(false)}>{label}</Link>
          })}
        </nav>
        <div className="header-tools">
          <Link to="/explore?focus=search" className="icon-button" aria-label="Search products" onClick={() => setMenuOpen(false)}><Search /></Link>
          <Link to="/explore?saved=wishlist" className="icon-button" aria-current={saved === 'wishlist' ? 'page' : undefined} aria-label={`Wishlist (${wishlistCount})`} onClick={() => setMenuOpen(false)}>
            <Heart />{wishlistCount > 0 && <span className="count-dot">{wishlistCount}</span>}
          </Link>
          <Link to="/explore?saved=bag" className="icon-button" aria-current={saved === 'bag' ? 'page' : undefined} aria-label={`Shopping bag (${bagCount})`} onClick={() => setMenuOpen(false)}>
            <ShoppingBag />{bagCount > 0 && <span className="count-dot">{bagCount}</span>}
          </Link>
          <Link to="/account" className="icon-button account-link" aria-current={location.pathname === '/account' ? 'page' : undefined} aria-label="ZenKart account" onClick={() => setMenuOpen(false)}><UserRound /></Link>
          <button className="icon-button menu-button" type="button" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-controls="main-navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  )
}
