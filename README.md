# ZenKart

ZenKart is a storefront built with HTML, plain CSS, and JavaScript with React. Anyone can browse. Visitors can create an optional ZenKart account to save and edit their profile. Vite builds the frontend, and the JavaScript Worker handles account verification and storage.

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

- Edit sample products, prices and retailer URLs in `src/data/products.js`.
- Edit category labels and images in `src/data/categories.js`.
- Place images in `public/images/`. Images fall back to a shared placeholder when unavailable.

Prices and ratings are illustrative. The Buy at Store buttons open retailer searches. Replace these with the product’s approved affiliate URL when available.

Product images are from the [DummyJSON demo dataset](https://dummyjson.com/docs/products). The collection photograph is from [Unsplash](https://images.unsplash.com/photo-1553062407-98eeb64c6a62). The site uses the supplied ZenKart wordmark.

The watch photograph in the homepage hero was created with the built-in ImageGen tool. Prompt used:

> Use case: product-mockup. Art-direct the main editorial photograph for a premium, monochrome shopping discovery website. Wide landscape 3:2 composition. Photoreal close-up of a single elegant analog wristwatch with a brushed stainless steel bracelet, charcoal sunray dial, simple applied silver baton markers, narrow polished bezel, and no insignia or readable writing. The watch rests at a diagonal across a sculptural matte graphite block whose top is precision-milled with deep, broad parallel grooves. Place the entire watch face slightly right of center, close enough to see fine textures, with the bracelet receding gently toward the upper right. The lower left stays darker with quieter texture, suitable for a small separate web caption if needed. Distinctive architectural angle, honest product scale, bright silver specular edges against sculptural shadows, soft directional key light from the upper left, premium editorial photography, nuanced grayscale with pure charcoal and silver highlights. The image fills the frame edge to edge. No text, branding, type, watermarks, hands, or extra products. No mockup borders or layout. Strong contrast while keeping the watch clearly legible.

## Analytics and personalization

Cookie consent selectors for Sitemap Builder are `#consent-accept-all`, `#consent-reject-optional`, `#consent-manage-preferences`, `#consent-save-preferences`, and `#consent-settings-footer`. Analytics and personalization use their existing saved preferences. The banner records the decision time, and sharing account details remains a separate opt-in.

Copy `.env.example` to `.env.local` and set `VITE_GA_MEASUREMENT_ID` to your approved Google Analytics 4 Measurement ID. Restart Vite or rebuild after changing it. Analytics stays off until a visitor saves consent in Analytics preferences in the footer. For a production GA4 property, review its Enhanced Measurement settings before enabling measurement. Search telemetry contains result counts only.

`src/services/analytics.js` contains separate GA4 and Salesforce event handling. The `index.html` head loads the Salesforce Website Connector beacon. Salesforce dispatch waits for the SDK and its own opt-in. Profile sharing requires an additional opt-in and uses data from a successful account action.

`web-connector-schema.json` keeps the recommended Salesforce records and adds ZenKart's engagement and optional profile records. It also adds the product attributes used by catalogue views to the existing catalogue record.

Sitemap Builder can match the `data-sf-page-type` and `data-sf-page-url` attributes on the document element. The seven page types are `home`, `explore`, `productDetail`, `about`, `account`, `wishlist`, and `shoppingBag`. Product data is available through `data-sf-product-*`, `data-sf-price`, and `data-sf-currency`. The bag exposes a JSON array in `data-sf-bag-items`. The catalogue search input is marked with `data-sf-search`.

React dispatches behavioural events by default. If the Salesforce-managed Sitemap owns page and product views, set `data-sf-page-tracking="sitemap"` on the document element before SDK initialization. React then asks the SDK to reevaluate the Sitemap on subsequent routes. Keep a single owner for each of the remaining interaction events.

The home hero, featured grid, and product detail related grid expose the content zones `home_hero_banner`, `home_featured_products`, and `pdp_related_products`. Related products use the existing catalogue category. Search results expose their count through `data-sf-result-count`.
