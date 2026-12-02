# ZenKart

ZenKart is a React, Vite and TypeScript storefront for discovering products and visiting retailer listings. Anyone can browse. Visitors can create an optional ZenKart account to save and edit their profile.

## Run locally

```sh
npm install
npm run build
npm run db:local
npm run preview
```

Open the preview at `http://localhost:8787`. Wrangler runs the same Worker and account API locally with a separate D1 database. Rebuild after edits. Use `npm run dev` for Vite's live storefront preview when working on layout and product browsing. Wishlist and shopping bag selections are stored in the visitor’s browser.

## Accounts

The account icon opens registration and sign-in. Accounts use passkeys and store a name and optional email address. The email is a profile detail. Sign-in uses the passkey saved in the visitor’s device or password manager. Passkeys created on localhost are separate from passkeys created on the hosted site. This release has no email verification or recovery flow.

`worker/account.js` handles passkey verification and account sessions. `drizzle/` contains the D1 schema migrations. The storefront stays public and only the signed-in visitor can view or edit their profile.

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
