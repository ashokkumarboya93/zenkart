# ZenKart

[Live storefront](https://zenkart.dealsday.chatgpt.site/#/) · [Explore products](https://zenkart.dealsday.chatgpt.site/#/explore) · [Analytics and personalization](#analytics-and-personalization) · [Audit and roadmap](#historical-audit-and-roadmap)

ZenKart is a storefront built with HTML, plain CSS, and JavaScript with React. Anyone can browse. Customers can sign in to save profile details and delivery addresses, keep a shopping bag, and place orders. Vite builds the frontend, and the JavaScript Worker handles authentication and D1 storage.

**ZenKart is a Salesforce Personalization and Data 360 practice store.** Checkout creates a persistent demonstration order without collecting payment or arranging delivery. **Buy at Store** opens a separate retailer search.

## Run locally

Use Node.js 24 and npm. Run these commands from the repository root.

```sh
npm ci
npm run build
npm run db:local
npm run preview
```

Open the preview at `http://localhost:8787`. Wrangler runs the same Worker and account API locally with a separate D1 database. Rebuild after edits. Use `npm run dev` for Vite's live storefront preview when working on layout and product browsing. Wishlists and shopping bags are saved to the signed-in customer's account in D1.

Use synthetic accounts for testing. The local preview includes the Salesforce Beacon. Use a mock SDK or a test connector to keep test events out of production analytics.

## Storefront routes

Append each hash route to the live origin or local preview URL. The current catalogue contains 36 products in six categories.

| Page | Route | Behavior |
| --- | --- | --- |
| Home | `#/` | Hero, featured products, categories and trending picks |
| Categories and trending | `#/?section=categories`, `#/?section=trending` | Sections on Home |
| Explore | `#/explore` | Search, category filtering and sorting |
| Search | `#/explore?focus=search` | Focuses the search input |
| Category | `#/explore?category=Watches` | Filters by category name |
| Everyday collection | `#/explore?collection=everyday` | Products under ₹5,000 |
| Product details | `#/product/airpods` | Product information, retailer link, shopping actions and related products |
| Login | `#/login` | Email and password or passkey |
| Register | `#/register`, `#/register?method=passkey` | Password or passkey registration |
| My Profile | `#/account` | Personal details, addresses, preferences and password settings |
| Wishlist | `#/explore?saved=wishlist` | Customer's saved products |
| Shopping bag | `#/explore?saved=bag` | Quantities, removal and totals |
| Checkout | `#/checkout` | Select or add an address and place an order |
| My Orders | `#/orders` | Customer order history |
| Order details | `#/orders/{orderId}` | Open an order from history to review or cancel it |
| About and support | `#/about`, `#/about?section=affiliate`, `#/about?section=contact` | Disclosure and placeholder contact information |

Profile, wishlist, bag, checkout and orders require authentication. Unknown routes and unavailable products show recovery links. Cookie Settings opens from the footer.

## Architecture and storage

| Path | Responsibility |
| --- | --- |
| [index.html](index.html), [src/main.jsx](src/main.jsx) | Startup loader, Beacon and React 19 entry point |
| [src/App.jsx](src/App.jsx), [src/navigation.jsx](src/navigation.jsx) | Hash routing, sign-in gates, consent controls, scrolling and page metadata |
| [src/components/](src/components/), [src/index.css](src/index.css) | Header, footer, media fallback, product cards, grids and responsive styles |
| [src/pages/](src/pages/) | Home, Explore, ProductDetails, About, Account, Profile and Commerce |
| [src/data/](src/data/), [public/](public/) | Bundled catalogue, categories, images and local Plus Jakarta Sans fonts |
| [src/services/](src/services/) | Account API client, session, passkeys, cart, wishlist and analytics |
| [worker/index.js](worker/index.js) | Static assets and API routing under `/api/account/` |
| [worker/account.js](worker/account.js), [worker/commerce.js](worker/commerce.js) | Authentication, customer data and shopping operations |
| [drizzle/](drizzle/) | D1 database migrations |
| [vite.config.js](vite.config.js), [scripts/build-worker.mjs](scripts/build-worker.mjs) | Vite build in `.zenkart-build/` and Worker packaging in `dist/server/index.js` |
| [wrangler.jsonc](wrangler.jsonc), [.openai/hosting.json](.openai/hosting.json) | Local Worker and ChatGPT Sites hosting configuration |

Cloudflare D1 provides persistent SQLite-based storage. The application uses ten tables.

| Tables | Stored information |
| --- | --- |
| `accounts`, `password_credentials`, `passkeys` | Personal details, preferences, Argon2id password hashes and passkey credentials |
| `sessions`, `account_challenges`, `account_limits` | Session records, temporary authentication challenges and rate limits |
| `addresses` | Saved delivery addresses |
| `customer_carts`, `customer_wishlist` | Customer-specific shopping state |
| `orders` | Order ID, status, total, purchased items and delivery address snapshots |

## Accounts

Sign in at `/#/login`, register at `/#/register`, or open My Profile at `/#/account`. Visitors can browse the storefront and sign in to use their wishlist, shopping bag, or orders. Existing passkeys continue to work on the hostname where they were created. My Profile includes delivery addresses, email preferences and password settings. Email verification and password recovery are outside the current checkout workflow.

`worker/account.js` handles passkey verification and account sessions. `worker/commerce.js` handles password authentication, profile changes, addresses, carts, and orders. `drizzle/` contains the D1 migrations.

The shopping bag is at `/#/explore?saved=bag`, checkout at `/#/checkout`, and order history at `/#/orders`. Checkout saves the items, prices and delivery address as they were when the order was placed. Orders start as Placed and can be cancelled while in that state. Checkout collects no online payment.

## Update the catalogue

- Edit sample products, prices and retailer URLs in `src/data/products.js`.
- Edit category labels and images in `src/data/categories.js`.
- Place images in `public/images/`. Images fall back to a shared placeholder when unavailable.

Prices and ratings are illustrative. The Buy at Store buttons open retailer searches. Replace these with the product’s approved affiliate URL when available.

Product images are from the [DummyJSON demo dataset](https://dummyjson.com/docs/products). The collection photograph is from [Unsplash](https://images.unsplash.com/photo-1553062407-98eeb64c6a62). The site uses the supplied ZenKart wordmark.

The watch photograph in the homepage hero was created with the built-in ImageGen tool. Prompt used:

> Use case: product-mockup. Art-direct the main editorial photograph for a premium, monochrome shopping discovery website. Wide landscape 3:2 composition. Photoreal close-up of a single elegant analog wristwatch with a brushed stainless steel bracelet, charcoal sunray dial, simple applied silver baton markers, narrow polished bezel, and no insignia or readable writing. The watch rests at a diagonal across a sculptural matte graphite block whose top is precision-milled with deep, broad parallel grooves. Place the entire watch face slightly right of center, close enough to see fine textures, with the bracelet receding gently toward the upper right. The lower left stays darker with quieter texture, suitable for a small separate web caption if needed. Distinctive architectural angle, honest product scale, bright silver specular edges against sculptural shadows, soft directional key light from the upper left, premium editorial photography, nuanced grayscale with pure charcoal and silver highlights. The image fills the frame edge to edge. No text, branding, type, watermarks, hands, or extra products. No mockup borders or layout. Strong contrast while keeping the watch clearly legible.

## Analytics and personalization

### Consent and GA4

Optional permissions start disabled. **Accept All** enables GA4 analytics, Salesforce tracking, name and email sharing, and phone and address sharing. **Reject Optional Cookies** disables optional tracking. The profile's marketing preference is independent.

| Action | Sitemap Builder selector |
| --- | --- |
| Accept All | `#consent-accept-all` |
| Reject Optional Cookies | `#consent-reject-optional` |
| Manage Preferences | `#consent-manage-preferences` |
| Save Preferences | `#consent-save-preferences` |
| Cookie Settings | `#consent-settings-footer` |

Browser storage keys are `zenkart-analytics-consent`, `zenkart-salesforce-consent` and `zenkart-cookie-preferences-saved-at`. GA4 receives search result counts only. Salesforce can also receive search terms that return catalogue matches.

Copy `.env.example` to `.env.local` and set `VITE_GA_MEASUREMENT_ID` to your approved Google Analytics 4 Measurement ID. Restart Vite or rebuild after changing it. Analytics stays off until a visitor saves consent in Analytics preferences in the footer. For a production GA4 property, review its Enhanced Measurement settings before enabling measurement. Search telemetry contains result counts only.

### Salesforce integration

| File | Responsibility |
| --- | --- |
| [index.html](index.html) | Loads the single Website Connector Beacon. Replace the existing script source when changing connectors. |
| [src/services/analytics.js](src/services/analytics.js) | Owns SDK initialization, consent updates and event dispatch. GA4 uses separate permission checks. |
| [src/App.jsx](src/App.jsx) | `NavigationEffects` supplies page context and coordinates page views. |
| [src/sitemap.js](src/sitemap.js) | Registers page types and zones after SDK readiness and reevaluates hash navigation. |
| [web-connector-schema.json](web-connector-schema.json) | Local Web Connector schema with 11 standard records and two custom records. |

The Beacon script loads independently of consent. Application event dispatch waits for tracking permission. Successful registration, login and profile saves attempt `zenkartProfile` and `contactPointEmail` when profile sharing is enabled. Phone and address events require the additional contact permission.

Customer Registration, Customer Login, Customer Logout, Bag Quantity Updated, Begin Checkout, Purchase, and Order Cancelled use the existing consent-gated Salesforce interaction path. Order events omit delivery addresses and contact information. GA4 purchase reporting uses a separate analytics consent setting. The profile email-updates preference is saved for a future marketing integration.

`web-connector-schema.json` keeps the recommended Salesforce records and adds ZenKart's engagement and optional profile records. It also adds the product attributes used by catalogue views to the existing catalogue record.

### Sitemap and content zones

The local sitemap defines **nine page types**. Home Page, Wishlist, Shopping Bag, Product Detail, Explore, Account, About, Checkout and Orders. Account groups login, registration and profile. Orders groups history and details.

At the audit baseline, React supplied `data-sf-page-type` and `data-sf-page-url` for seven contexts. Checkout and Orders lacked these values. Product data uses `data-sf-product-*`, `data-sf-price` and `data-sf-currency`. The bag exposes JSON in `data-sf-bag-items`. Search uses `data-sf-search` and `data-sf-result-count`.

React owns Salesforce event dispatch. The local Sitemap registers after the SDK is ready, matches the committed hash route, and asks Salesforce to reevaluate on navigation. The app owns the active browser configuration and replaces stale local rules.

Keep SDK initialization and event dispatch in `analytics.js`. Analytics starts the local sitemap directly after SDK readiness. See [the integration audit](SALESFORCE_AUDIT.md) and [product master CSV](zenkart-products.csv). Review the active connector configuration before changing Sitemap Builder.

| Zone | DOM selector | Component |
| --- | --- | --- |
| `home_hero_banner` | `#home-hero-banner` | [Home.jsx](src/pages/Home.jsx) |
| `home_featured_products` | `#home-featured-products` | [Home.jsx](src/pages/Home.jsx) |
| `pdp_related_products` | `#pdp-related-products` | [ProductDetails.jsx](src/pages/ProductDetails.jsx), when related products exist |

### Data 360 verification

1. Compare the published schema with the local JSON. Check the custom records `zenkartInteraction` and `zenkartProfile` alongside the standard records.
2. Verify all 36 Product records, their names, prices, categories, image URLs and destination URLs. Keep `product.id` stable across browsing, cart and order lines. Confirm the Product Browse Engagement relationship resolves to the same Product.
3. Check that `orderItem.orderEventId` matches the parent `order.eventId`. The business `orderId` identifies the purchase separately.
4. Test a two-line purchase with quantities two and one. Expect one order, two lines, three units and a total calculated from unit prices and quantities.
5. Inspect Product Order Engagement, Sales Order Product Engagement and any transactional Sales Order and Sales Order Product mappings. Test existing Identity Resolution rules with anonymous, signed-in and shared-device scenarios before changing them.

See Salesforce's [SDK event translation](https://developer.salesforce.com/docs/data/salesforce-interactions-sdk/guide/c360a-api-translating-sdk-events-to-web-connector-schemas.html) and [Website Connector mappings](https://developer.salesforce.com/docs/data/data-cloud-int/guide/c360-a-web-connector-data-mappings.html).

## Product discovery

The homepage features six editorial slides and a New Arrivals grid with category filters. Each of the six categories has six products. Curated For You and You May Also Like retain their existing content zones. The middle Recently Viewed shelf appears after a product visit. Only products with verified alternate photographs show thumbnails.

New catalogue photography comes from [DummyJSON](https://dummyjson.com/docs/products). The additional monochrome category banners use Unsplash photographs for [electronics](https://images.unsplash.com/photo-1505740420928-5e560c06d30e), [fashion](https://images.unsplash.com/photo-1542291026-7eec264c27ff), [grooming](https://images.unsplash.com/photo-1541643600914-78b084683601), [accessories](https://images.unsplash.com/photo-1511499767150-a48a237f0083), [lifestyle](https://images.unsplash.com/photo-1553062407-98eeb64c6a62).

## Storefront upgrade

**Buy Now** adds one unit when absent, preserves the quantity of an existing bag line and opens checkout for the full bag. A guest can complete sign-in or registration in the same tab to resume the action. **Buy at Store** remains an external search. Recently Viewed stores up to four IDs locally under `zenkart-recently-viewed`. It is independent of Salesforce identity.

The nine sitemap types now have React page coverage. Order detail URLs are normalized. The standard Salesforce order interaction is the canonical purchase. GA4 remains separate.

### Optional decision configuration

Set the following build variables to verified Salesforce Personalization Point API names. Leave them blank for local defaults. Restart Vite or rebuild after changes. A DOM zone does not configure a point.

| Variable | Zone | Expected content in a matching personalization |
| --- | --- | --- |
| `VITE_SF_HERO_POINT` | `home_hero_banner` | `attributes` or first `data` row with headline, subheadline, imageUrl, ctaText and ctaUrl |
| `VITE_SF_FEATURED_POINT` | `home_featured_products` | Ordered `data` rows with productId or id |
| `VITE_SF_RELATED_POINT` | `pdp_related_products` | Same ordered product rows, excluding the current product |

Use HTTPS images and same-store CTA routes. The app calls [Personalization.fetch](https://developer.salesforce.com/docs/marketing/einstein-personalization/guide/request-personalization-through-sitemap.html) only with tracking permission. Validate the response field mapping in the target organization. Existing content stays visible while waiting and on timeout.

## Historical audit and roadmap

**Review baseline** — [0fc0673](https://github.com/ashokkumarboya93/zenkart/tree/0fc0673), 20 December 2026. The public review covered 15 product routes, the three zone selectors and sample widths from 320 to 1440 pixels. SDK behavior was checked with a simulated SDK. Live Data 360 ingestion, identity resolution, campaign delivery and GA4 receipt remain unverified.

### Phase 1 — Correct the existing journey

- [ ] Align homepage matching for the bare domain and `#/`. Match product URLs with query parameters.
- [ ] Supply checkout and order page context without exposing order IDs. Distinguish a sign-in prompt from a genuine bag view. Review GA4's `/unavailable` fallback.
- [ ] Check sitemap reinitialization after consent withdrawal. Explain the full scope of Accept All on the first banner.
- [ ] Count one canonical purchase across custom and standard events. Link cancellations to the correct order.
- [ ] Resume shopping actions after login, recover expired sessions and confirm order placement clearly.
- [ ] Clarify external retailer links, add support and privacy information, and introduce regression tests.

### Phase 2 — Improve shopping

Preserve search context, add price filtering and a direct wishlist-to-bag action, improve product availability information and support default addresses. Prioritize password recovery before wider customer use. The current demo has no live stock, shipping updates or customer notification delivery.

### Phase 3 — Introduce personalization

Start with the existing hero zone after validating consent and page matching. Keep default content available when no experience is returned. Validate Product and identity relationships before adding recently viewed items, category-based content, featured and related recommendations. Cart and abandonment experiences also need reliable cart state, purchase suppression and appropriate activation permissions.

## Manual smoke test

Use the full local preview and synthetic accounts. The repository currently has no automated test script.

1. Start with fresh browser storage. Reject optional cookies and check for optional events. Reopen Cookie Settings and test tracking, profile and contact permissions separately.
2. Search for AirPods, sort by price and open a product. Check the hero, featured and related selectors on their respective pages.
3. As a guest, open wishlist, bag, checkout and orders. Verify the sign-in prompt. Register, save a product, update the bag and reload.
4. Add an address and place a demonstration order. Compare the order total with the bag, check the cleared bag and cancel the placed order.
5. Sign out and use a second account. Confirm that the first customer's saved items, addresses and orders remain private.
6. With a test SDK, inspect initialization, route matching, event counts and consent withdrawal. Record known gaps separately from regressions.
