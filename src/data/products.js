export function salesforceProduct(product, base = window.location.origin + window.location.pathname) {
  return {
    productId: product.id,
    productName: product.name,
    productCategory: product.category,
    price: product.price,
    currency: 'INR',
    productUrl: new URL('#/product/' + encodeURIComponent(product.id), base).href,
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
  listing({
    newArrival: true, id: 'jordan-one', spotlight: true, name: 'Air Jordan 1 Red & Black', category: 'Fashion', price: 11995,
    description: 'A high-top basketball silhouette with bold red panels and a padded collar.',
    highlights: ['Lace-up fit', 'High top'], images: ['jordan-one-side'],
  }),
  listing({
    newArrival: true, id: 'grey-dress', spotlight: true, name: 'Grey Day Dress', category: 'Fashion', price: 2299,
    description: 'An understated grey dress to pair with flats or a light jacket.',
    highlights: ['Grey finish', 'Daywear'], images: ['grey-dress-side'],
  }),
  listing({
    newArrival: true, id: 'ck-heels', name: 'Calvin Klein Heels', category: 'Fashion', price: 5499,
    description: 'An elegant heel for tailored trousers and evening dresses.',
    highlights: ['Raised heel', 'Dress shoes'], images: ['ck-heels-side'],
  }),
  listing({
    newArrival: true, id: 'tartan-dress', name: 'Tartan Dress', category: 'Fashion', price: 1899,
    description: 'A checked dress with a classic tartan pattern for weekend plans.',
    highlights: ['Tartan check', 'Daywear'], images: ['tartan-dress-side'],
  }),
  listing({
    newArrival: true, id: 'longines-master', spotlight: true, name: 'Longines Master Collection', category: 'Watches', price: 245000,
    description: 'An intricate dial and traditional case for a dressed-up wrist.',
    highlights: ['Analogue dial', 'Dress watch'], images: ['longines-master-side'],
  }),
  listing({
    newArrival: true, id: 'submariner', name: 'Rolex Submariner', category: 'Watches', price: 980000,
    description: 'A sports watch with a rotating bezel and bold hour markers.',
    highlights: ['Dive styling', 'Metal bracelet'], images: ['submariner-side'],
  }),
  listing({
    newArrival: true, id: 'iwc-steel', name: 'IWC Ingenieur Automatic', category: 'Watches', price: 1060000,
    description: 'A steel automatic watch with a sculpted case and integrated bracelet.',
    highlights: ['Steel case', 'Automatic movement'], images: ['iwc-steel-side'],
  }),
  listing({
    newArrival: true, id: 'gold-watch', name: 'Gold Tone Wristwatch', category: 'Watches', price: 3499,
    description: 'A warm gold finish that pairs easily with simple jewellery.',
    highlights: ['Gold tone', 'Analogue display'], images: ['gold-watch-side'],
  }),
  listing({
    newArrival: true, id: 'macbook-pro', name: 'MacBook Pro 14-inch', category: 'Electronics', price: 169900,
    description: 'A space grey notebook with a compact footprint for a mobile workspace.',
    highlights: ['14-inch display', 'Space grey'], images: ['macbook-pro-side'],
  }),
  listing({
    newArrival: true, id: 'ipad-mini', spotlight: true, name: 'Apple iPad mini', category: 'Electronics', price: 46900,
    description: 'A small tablet for reading, sketching and watching films on the go.',
    highlights: ['Starlight finish', 'Touch display'], images: ['ipad-mini-side'],
  }),
  listing({
    newArrival: true, id: 'beats-flex', name: 'Beats Flex Earphones', category: 'Electronics', price: 4999,
    description: 'Lightweight wireless earphones with a flexible band for everyday listening.',
    highlights: ['Wireless audio', 'In-ear fit'],
  }),
  listing({
    newArrival: true, id: 'blue-handbag', spotlight: true, name: 'Blue Handbag', category: 'Accessories', price: 1899,
    description: 'A pop of blue to finish a neutral outfit, with room for everyday essentials.',
    highlights: ['Blue finish', 'Carry handles'], images: ['blue-handbag-side'],
  }),
  listing({
    newArrival: true, id: 'crystal-earrings', spotlight: true, name: 'Green Crystal Earrings', category: 'Accessories', price: 1299,
    description: 'Green crystal accents catch the light for a subtle evening detail.',
    highlights: ['Green stones', 'Matching pair'], images: ['crystal-earrings-side'],
  }),
  listing({
    newArrival: true, id: 'prada-bag', name: 'Prada Handbag', category: 'Accessories', price: 149900,
    description: 'A statement handbag with a structured profile for city dressing.',
    highlights: ['Designer bag', 'Structured shape'], images: ['prada-bag-side'],
  }),
  listing({
    newArrival: true, id: 'white-backpack', spotlight: true, name: 'Ivory Daypack', category: 'Lifestyle', price: 2699,
    description: 'A light-toned backpack for a change of clothes and small daily essentials.',
    highlights: ['Faux leather', 'Shoulder straps'], images: ['white-backpack-side'],
  }),
  listing({
    newArrival: true, id: 'lunch-box', name: 'Everyday Lunch Box', category: 'Lifestyle', price: 799,
    description: 'A compact lunch container to carry a homemade meal to work.',
    highlights: ['Portable design', 'Lidded container'],
  }),
  listing({
    newArrival: true, id: 'mug-tree', name: 'Countertop Mug Tree', category: 'Lifestyle', price: 1199,
    description: 'Hang favourite mugs within reach and free up cupboard space.',
    highlights: ['Countertop stand', 'Individual hooks'], images: ['mug-tree-side'],
  }),
  listing({
    newArrival: true, id: 'spice-rack', name: 'Kitchen Spice Rack', category: 'Lifestyle', price: 1599,
    description: 'A countertop organiser that keeps seasonings close at hand.',
    highlights: ['Kitchen storage', 'Freestanding design'],
  }),
  listing({
    newArrival: true, id: 'dior-jadore', name: "Dior J'adore", category: 'Grooming', price: 12900,
    description: 'A floral perfume with a sculpted bottle and a distinctive gold neck.',
    highlights: ['Floral fragrance', 'Spray bottle'], images: ['dior-jadore-side'],
  }),
  listing({
    newArrival: true, id: 'gucci-bloom', spotlight: true, name: 'Gucci Bloom', category: 'Grooming', price: 10500,
    description: 'A white floral scent built around jasmine and tuberose.',
    highlights: ['Floral fragrance', 'Eau de parfum'], images: ['gucci-bloom-side'],
  }),
  listing({
    newArrival: true, id: 'olay-shea', name: 'Olay Shea Butter Body Wash', category: 'Grooming', price: 599,
    description: 'A creamy daily body wash with shea butter for the shower.',
    highlights: ['Shea butter', 'Body cleanser'], images: ['olay-shea-side'],
  }),
]
