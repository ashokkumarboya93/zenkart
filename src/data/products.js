export function salesforceProduct(product) {
  return {
    productId: product.id,
    productName: product.name,
    productCategory: product.category,
    price: product.price,
    currency: 'INR',
    productUrl: new URL('#/product/' + encodeURIComponent(product.id), window.location.origin + window.location.pathname).href,
  }
}

export function productResolverData(product) {
  const { productId, productName, productCategory, price, currency, productUrl } = salesforceProduct(product)
  return {
    'data-sf-product-id': productId,
    'data-sf-product-name': productName,
    'data-sf-product-category': productCategory,
    'data-sf-price': price,
    'data-sf-currency': currency,
    'data-sf-product-url': productUrl,
  }
}

export const formatPrice = (price) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(price)

// Sample catalogue values and retailer search links for the static demo.
const listing = (product, store = 'Amazon India') => ({
  ...product,
  image: product.id,
  retailer: store,
  affiliateUrl: (store === 'Flipkart' ? 'https://www.flipkart.com/search?q=' : 'https://www.amazon.in/s?k=') + encodeURIComponent(product.name),
})

export const products = [
  listing({
    id: 'airpods-max', name: 'Apple AirPods Max', category: 'Electronics', price: 54900, originalPrice: 59900, rating: 4.8, featured: true,
    description: 'Over-ear headphones with a mesh headband and soft ear cushions. A considered pick for focused listening at your desk or on the move.',
    highlights: ['Active noise cancellation', 'Over-ear fit', 'Silver finish'],
  }),
  listing({
    id: 'cellini', name: 'Rolex Cellini Date', category: 'Watches', price: 1180000, rating: 4.9, featured: true,
    description: 'A dress watch with a black dial, warm metal detailing and a dark leather strap.',
    highlights: ['Black dial', 'Date subdial', 'Leather strap'],
  }),
  listing({
    id: 'future-rider', name: 'Puma Future Rider Trainers', category: 'Fashion', price: 4999, originalPrice: 6999, rating: 4.6, featured: true,
    description: 'Retro running lines and a layered upper give these trainers an easy place in a casual wardrobe.',
    highlights: ['Lace-up closure', 'Layered upper', 'Rubber outsole'],
  }, 'Flipkart'),
  listing({
    id: 'handbag', name: 'Structured Black Handbag', category: 'Accessories', price: 2999, originalPrice: 3999, rating: 4.5, featured: true,
    description: 'A structured black bag with enough room for the essentials and a shape that works from day to evening.',
    highlights: ['Top handles', 'Structured silhouette', 'Black finish'],
  }),
  listing({
    id: 'airpods', name: 'Apple AirPods', category: 'Electronics', price: 12900, originalPrice: 14900, rating: 4.7, trending: true,
    description: 'Compact wireless earbuds in a pocket-sized charging case for everyday calls and listening.',
    highlights: ['Wireless earbuds', 'Charging case', 'White finish'],
  }),
  listing({
    id: 'backpack', name: 'Faux Leather Daypack', category: 'Lifestyle', price: 2499, originalPrice: 2999, rating: 4.4, trending: true,
    description: 'A light-toned daypack for short commutes and weekends, with a clean silhouette and a front pocket.',
    highlights: ['Adjustable shoulder straps', 'Front pocket', 'Faux leather'],
  }, 'Flipkart'),
  listing({
    id: 'ck-one', name: 'Calvin Klein CK One', category: 'Grooming', price: 3299, originalPrice: 3999, rating: 4.6, trending: true,
    description: 'A fresh unisex fragrance in a simple frosted bottle, suited to an everyday routine.',
    highlights: ['Eau de toilette', 'Fresh fragrance', 'Unisex'],
  }),
  listing({
    id: 'homepod', name: 'Apple HomePod mini', category: 'Electronics', price: 10900, rating: 4.5,
    description: 'A compact fabric-covered speaker that fits neatly on a desk, shelf or bedside table.',
    highlights: ['Compact design', 'Mesh exterior', 'Space grey'],
  }),
  listing({
    id: 'leather-watch', name: 'Classic Leather Strap Watch', category: 'Watches', price: 2499, originalPrice: 3499, rating: 4.2,
    description: 'An everyday watch with a simple face and a brown strap that pairs well with casual outfits.',
    highlights: ['Brown leather strap', 'Analogue display'],
  }),
  listing({
    id: 'short-sleeve-shirt', name: 'Short-Sleeve Button-Up', category: 'Fashion', price: 1499, rating: 4.3,
    description: 'An easy short-sleeve shirt to wear open over a tee or buttoned on its own.',
    highlights: ['Short sleeves', 'Button front', 'Collared neckline'],
  }),
  listing({
    id: 'black-sunglasses', name: 'Black Frame Sunglasses', category: 'Accessories', price: 1199, originalPrice: 1599, rating: 4.4,
    description: 'Dark frames and a straightforward shape make these sunglasses easy to pair.',
    highlights: ['Black frame', 'Tinted lenses'],
  }),
  listing({
    id: 'classic-sunglasses', name: 'Classic Tinted Sunglasses', category: 'Accessories', price: 999,
    description: 'A familiar frame shape with tinted lenses for a simple finishing touch.',
    highlights: ['Tinted lenses', 'Classic silhouette'],
  }),
  listing({
    id: 'aluminium-cup', name: 'Black Aluminium Cup', category: 'Lifestyle', price: 649, rating: 4.2,
    description: 'A simple aluminium cup with a dark finish for an organised desk or kitchen shelf.',
    highlights: ['Aluminium construction', 'Black finish'],
  }),
  listing({
    id: 'body-lotion', name: 'Vaseline Men Body & Face Lotion', category: 'Grooming', price: 399, originalPrice: 499, rating: 4.4,
    description: 'A daily moisturiser for face and body in an easy-to-use bottle.',
    highlights: ['Face and body lotion', 'Daily care'],
  }),
  listing({
    id: 'coco-noir', name: 'Chanel Coco Noir', category: 'Grooming', price: 14900, rating: 4.7,
    description: 'An evening fragrance presented in a glossy black bottle with warm metallic detailing.',
    highlights: ['Eau de parfum', 'Amber fragrance'],
  }),
]
