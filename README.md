# ZenKart

ZenKart is a static React, Vite and TypeScript demo for discovering products and visiting retailer listings.

## Run locally

```sh
npm install
npm run dev
npm run build
```

Use `npm run preview` to serve the production build in `dist/`. The app uses hash routes, so product links work on static hosts without a route rewrite. Wishlist and shopping bag selections are stored in the visitor’s browser.

## Update the catalogue

- Edit sample products, prices and retailer URLs in `src/data/products.ts`.
- Edit category labels and images in `src/data/categories.ts`.
- Place images in `public/images/`. Images fall back to a shared placeholder when unavailable.

Prices and ratings are illustrative. The Buy at Store buttons open retailer searches. Replace these with the product’s approved affiliate URL when available.

Product images are from the [DummyJSON demo dataset](https://dummyjson.com/docs/products). The collection photograph is from [Unsplash](https://images.unsplash.com/photo-1553062407-98eeb64c6a62). The site uses the supplied ZenKart wordmark.

The hero was created with the built-in ImageGen tool. Prompt used:

> Use case: product-mockup. Asset type: ZenKart ecommerce hero photograph, wide landscape. A single pair of sculptural matte-black wireless over-ear headphones with soft black fabric and brushed graphite, placed diagonally on a broad charcoal concrete plinth. Three-quarter view from slightly above, large headphones completely contained in frame with generous breathing space. Dark graphite seamless studio walls, directional softbox daylight from upper right casts a broad diagonal band of light onto the set, deep shadows and fine tactile stone grain. Restrained black-and-white luxury product photography, beautiful tonal separation with clearly visible product shape, natural realism. No text, no logos, no people, no additional objects.

## Analytics and personalization

Copy `.env.example` to `.env.local` and set `VITE_GA_MEASUREMENT_ID` to your approved Google Analytics 4 Measurement ID. Restart Vite or rebuild after changing it. Analytics stays off until a visitor saves consent in Analytics preferences in the footer. For a production GA4 property, review its Enhanced Measurement settings before enabling measurement. Search telemetry contains result counts only.

`src/services/analytics.ts` owns GA4 script loading and event dispatch. `src/services/personalization.ts` exposes placeholders for the official Salesforce Marketing Cloud Personalization Web SDK.
