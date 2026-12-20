import { useEffect, useState } from 'react'
import { Link } from '../navigation.jsx'
import { ArrowLeft, ArrowRight } from './Icons.jsx'
import Media from './Media.jsx'
import { products } from '../data/products.js'

const slides = [
  ['Watches', 'Time, refined.', 'From brushed steel to soft leather, find a watch for every occasion.', 'hero-watches', 'Steel watch on sculpted graphite'],
  ['Fashion', 'In motion.', 'Discover bold sneakers, tailored heels and easy weekend looks.', 'story-1', 'Black knit running shoe'],
  ['Electronics', 'Sound on.', 'Headphones and speakers for the commute, the studio and home.', 'story-0', 'Over-ear headphones'],
  ['Accessories', 'Final touches.', 'Find a new silhouette in sunglasses, jewellery and bags.', 'story-3', 'Round sunglasses reflected on marble'],
  ['Grooming', 'A signature scent.', 'Explore fresh, floral and warm fragrances for day and evening.', 'story-2', 'Glass perfume bottle'],
  ['Lifestyle', 'Pack light.', 'Daypacks and simple essentials for a well-organised day.', 'story-4', 'Minimal black backpack'],
].map(([label, headline, subheadline, image, alt]) => ({
  label, headline, subheadline, image, alt, ctaText: 'Explore ' + label, to: '/explore?category=' + label,
}))

function validate(content) {
  if (!content || !['headline','subheadline','imageUrl','ctaText','ctaUrl'].every(key =>
    typeof content[key] === 'string' && content[key].trim())) return null
  if (content.headline.length > 48 || content.subheadline.length > 130 || content.ctaText.length > 32) return null
  try {
    const image = new URL(content.imageUrl, location.origin)
    const target = new URL(content.ctaUrl, location.origin)
    if (!content.imageUrl.startsWith("/") && !content.imageUrl.startsWith("https://")) return null
    if (image.protocol !== 'https:' && image.origin !== location.origin || image.username || image.password) return null
    if (!/^([/#]|https?:)/.test(content.ctaUrl) || target.origin !== location.origin || target.username || target.password) return null
    const to = target.hash ? target.hash.slice(1) : target.pathname + target.search
    const path = to.split('?')[0]
    if (!['/', '/explore', '/about'].includes(path) && !products.some(p => path === '/product/' + p.id)) return null
    return { ...content, to, image: image.href, label: 'The ZenKart edit', alt: content.headline }
  } catch { return null }
}

export default function Hero({ content }) {
  const [index, setIndex] = useState(0)
  const [hover, setHover] = useState(false)
  const [focus, setFocus] = useState(false)
  const [paused, pause] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [ready, setReady] = useState(null)
  useEffect(() => {
    const slide = validate(content)
    if (!slide) return
    const image = new Image()
    image.referrerPolicy = 'no-referrer'
    image.onload = () => { setReady({ content, slide }); setIndex(0) }
    image.src = slide.image
    return () => { image.onload = null }
  }, [content])
  const stopped = paused || hover || focus
  useEffect(() => {
    if (stopped) return
    const timer = setTimeout(() => setIndex((index + 1) % slides.length), 7000)
    return () => clearTimeout(timer)
  }, [index, stopped])
  const custom = content && ready?.content === content && index === 0
  const slide = custom ? ready.slide : slides[index]
  return <section id="home-hero-banner" data-content-zone="home_hero_banner" className="hero campaign"
    aria-roledescription="carousel" aria-label="Collections" onKeyDown={event => {
      if (event.key === "ArrowLeft") setIndex((index + slides.length - 1) % slides.length)
      if (event.key === "ArrowRight") setIndex((index + 1) % slides.length)
    }} onMouseEnter={() => setHover(true)}
    onMouseLeave={() => setHover(false)} onFocus={() => setFocus(true)}
    onBlur={event => setFocus(event.currentTarget.contains(event.relatedTarget))}>
    <div className="hero-copy">
      <div className="story" key={slide.headline} aria-live={stopped ? 'polite' : 'off'}>
        <span>{slide.label}</span>
        <h1 id="hero-title">{slide.headline}</h1>
        <p>{slide.subheadline}</p>
      </div>
      <Link className="button button-primary" to={slide.to}>{slide.ctaText}</Link>
      <div className="slide-controls">
        <span className="slide-position">0{index + 1} / 0{slides.length}</span>
        <button aria-label="Previous slide" onClick={() => setIndex((index + slides.length - 1) % slides.length)}><ArrowLeft size={17} /></button>
        {slides.map((item, i) => <button key={item.label} className="marker" aria-label={'Slide ' + (i + 1)}
          aria-current={i === index} onClick={() => setIndex(i)} />)}
        <button aria-label="Next slide" onClick={() => setIndex((index + 1) % slides.length)}><ArrowRight size={17} /></button>
        <button onClick={() => pause(!paused)}>{paused ? 'Play' : 'Pause'}</button>
      </div>
    </div>
    <Link className="hero-feature" to={slide.to} aria-label={slide.ctaText}>
      <div className="hero-media" key={slide.image}>
        {custom ? <img src={slide.image} referrerPolicy="no-referrer" alt={slide.alt} onError={() => setReady(null)} />
          : <Media image={slide.image} alt={slide.alt} fetchPriority="high" />}
      </div>
    </Link>
  </section>
}
