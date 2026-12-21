# ZenKart Salesforce connector audit

> Historical audit of the previous app-managed implementation. For this branch follow [managed sitemap setup](SALESFORCE_SITEMAP_SETUP.md) and [schema setup](SALESFORCE_SCHEMA_SETUP.md).

21 December 2026 · baseline ee188f8 · branch `audit/salesforce-connector`

## Evidence and changes

Reviewed the Vite entry, hash router, React page effects, catalogue and zone components, commerce and account call sites, analytics, schema and the public Beacon referenced by `index.html`. There is no locally pinned Salesforce SDK. The CDN can change independently.

The sampled Beacon includes an older ZenKart sitemap that subscribes to the legacy ready event and hash changes. Its guard can skip a newer configuration, and the previous local code logged success before an asynchronous registration could settle. The Beacon's current `initSitemap` returns a boolean and starts page evaluation separately. Registration success does not establish a matched page or a delivered decision.

- `src/main.jsx`, `src/services/analytics.js` and `src/sitemap.js` now use a direct handoff after consent-aware initialization. Retiring the shared ready event and legacy window flags keeps the embedded listener dormant. **Do not paste this ES module into Sitemap Builder.** It imports the application catalogue.
- The module coalesces registration, recognizes its own installed page-type array, applies the current configuration over stale rules, awaits registration, and handles false, throws and rejected promises. One automatic retry follows failure. Further explicit starts or renewed opt-in can retry. Hash changes during registration are reconciled on completion. Withdrawal detaches the navigation listener. The SDK send guard remains active to protect queued sends.
- `src/App.jsx` and the sitemap share the Worker-generated UUID v4 order route. A private visit key differentiates orders while public page metadata and translated source URLs use `/orders/detail`. Product IDs retain case. Route segments ignore case and trailing slashes. The app's account gate uses the same case handling.
- `web-connector-schema.json` adds optional Text `interactionName` on both child records, observed in serialized events. Other fields and primary keys are unchanged. The Beacon supplies numeric anonymous flag 1. The pre-send adapter preserves its value as text to match Salesforce's [translation reference](https://developer.salesforce.com/docs/data/salesforce-interactions-sdk/guide/c360a-api-translating-sdk-events-to-web-connector-schemas.html) and the existing connector definition.
- `src/data/products.js` accepts an optional URL base for `scripts/export-products.mjs`. The browser default stays unchanged. `zenkart-products.csv` is a separate file-upload source. `scripts/test-salesforce.mjs` provides local regression checks.

## Event-to-schema mapping

The SDK supplies category, dateTime (DateTime), deviceId, eventId, eventType and sessionId. The other envelope fields are Text. Engagement keys use eventId. Profile keys use deviceId per connector convention. All fields below are Text unless specified. Required business fields are marked **bold**. Optional source, pageView (Number), personalization and referrer fields depend on SDK context.

| Record | Application or SDK input → connector fields | Audit result |
| --- | --- | --- |
| cart | Add To Cart / Remove From Cart → **interactionName** | Parent engagement. Quantity-only edits use the custom record. |
| cartItem | **cartEventId**, **catalogObjectId**, **catalogObjectType**, **quantity** (Number), price (Number), currency, interactionName | Parent key equals cart.eventId. New optional interactionName. |
| catalog | View Catalog Object → **interactionName**, **id**, **type**, attributeName, attributeCategory, attributePrice (Number), attributeCurrency, attributeUrl | Product browse engagement only. Product ID equals the catalogue key. |
| consentLog | SDK consent change → **status**, provider, purpose | Observed opt-in and opt-out with ZenKart tracking consent. |
| order | Purchase → **interactionName**, **orderId**, orderTotalValue (Number), orderCurrency | One standard purchase for a newly created order. Business ID differs from eventId. |
| orderItem | **orderEventId**, **catalogObjectId**, **catalogObjectType**, **quantity** (Number), price (Number), currency, interactionName | Parent key equals order.eventId. Price is per unit. New optional interactionName. |
| zenkartInteraction | **interactionName**, pageType, pageUrl, productId, productName, productCategory, price (Number), currency, productUrl, searchKeyword, resultCount (Number), retailer, quantity (Number) | Only relevant attributes per action. Page View, Home Page View, Product Listing View, View Bag, Search, Category View, product / related / affiliate clicks, account actions, wishlist, Bag Quantity Updated, Begin Checkout and Order Cancelled. |
| contactPointAddress | user.attributes → **addressLine1**, **city**, **stateProvince**, **postalCode**, **country** | Street and region remapped on save. No lines 2–4 sent. |
| contactPointEmail | user.attributes → **email** | Nonempty account email with profile permission. |
| contactPointPhone | user.attributes → **phoneNumber** | Trimmed phone on registration / details save with additional permission. |
| identity | SDK → **isAnonymous** | Automatic anonymous marker only. No explicit known identity payload. |
| partyIdentification | **IDName**, **IDType**, **userId** | Schema and isolated synthetic fixture only. No application emitter. |
| zenkartProfile | user.attributes → fullName, email | Both optional in schema. Code requires both before dispatch. |

One explicit Page View per eligible normalized visit. Context actions and standard product views are separate interactions. Filter-only changes do not generally produce another Page View. The SDK's implicit action with pageView true and no interaction is cancelled. Page View is a custom interaction name. Do not infer that the optional numeric pageView field is populated. A client-side dispatch cannot guarantee exactly-once network delivery.

The sampled Beacon also generated **MetadataUpdate** during consent handling. It is outside the 13-record schema. Confirm connector handling in ingestion diagnostics before adding any custom definition. Preserve consent records. The app does not explicitly send personalizationId, personalizationContentId, optional source metadata, additional identity attributes or party identifiers. SDK enrichment varies. There is no dedicated order ID on the custom cancellation action.

## Identity and consent

- deviceId identifies a browser/device context. Multiple customers can share it and one customer can use multiple devices. A profile primary key does not ensure person-level uniqueness or preserve every saved address. Validate overwrite behavior, logout, shared-device separation and anonymous-to-known association before activation.
- A local account UUID exists but is not sent as partyIdentification. Name/email sharing uses the profile permission. Phone/address additionally require contactDetails. Do not assume an email is verified or that a delivery recipient is the purchaser. Keep customer identity and consent mappings separate. No Identity Resolution changes were made.
- Rejecting optional tracking blocks application initialization, sends and decisions. The script itself can load before opt-in. Withdrawal suppresses optional sends and stops sitemap navigation. SDK opt-out metadata may still be delivered. GA4 consent and marketing preferences remain independent.

## Goods Product upload

Run `node scripts/export-products.mjs` to regenerate, or append `--check` to compare. Import the UTF-8 CSV into a separate file-upload Data Stream. Use productId as a Text primary key, price as Number and other columns as Text. Confirm key qualifiers and data space with the existing browse and purchase mappings.

| CSV | [Goods Product](https://developer.salesforce.com/docs/data/data-cloud-dmo-mapping/guide/c360dm-goods-product-dmo.html) mapping |
| --- | --- |
| productId | `ssot__GoodsProduct__dlm.ssot__Id__c` (primary key) |
| productName | `ssot__Name__c` |
| category | Resolve a Product Category ID for `ssot__PrimaryProductCategory__c` or retain the label in a text extension. |
| price, currency | Sample selling price and INR. Confirm a supported pricing relationship or approved extension. Do not infer MSRP. |
| imageUrl, productUrl | Confirm mapped URL attributes or approved extensions in the target org. |

Validate 36 unique rows and joins to Product Browse Engagement, shopping cart and sales order product records. Test a multi-quantity order against the stored total. No upload or org mapping was performed.

## Decisions and verification

The inspected SDK exposes [Personalization.fetch](https://developer.salesforce.com/docs/marketing/einstein-personalization/guide/request-personalization-through-sitemap.html) with a names array and a personalizations array matched on personalizationPointName. Verify actual point API names, eligibility, data space and output fields before configuring the build. These are application contracts, not verified campaign outputs.

| Zone / selector | Build variable | Expected application content |
| --- | --- | --- |
| home_hero_banner / #home-hero-banner | VITE_SF_HERO_POINT | attributes or first data row with headline, subheadline, imageUrl, ctaText and ctaUrl |
| home_featured_products / #home-featured-products | VITE_SF_FEATURED_POINT | ordered data rows with productId or id |
| pdp_related_products / #pdp-related-products | VITE_SF_RELATED_POINT | same product contract excluding current product |

Blank configuration leaves defaults intact. Requests coalesce by consent revision, page URL and zones. A 3.5 second timeout ignores late results without cancelling the SDK transport. Navigation cleanup and consent checks prevent stale rendering. Recently Viewed uses local storage only.

### Checks

- `node --check src/sitemap.js`, `node scripts/test-salesforce.mjs`, `node scripts/export-products.mjs --check`, `npm run build`. The test deliberately fails the first registration and initialization before retrying.
- Browser checks with mock decisions verified nine route groups, three zone selectors, hero rendering, invalid hero fallback, ranked ID filtering and late response fallback. All 36 live destinations loaded the matching product title and primary image against the existing live site.
- Separate offline browser run with the downloaded Beacon, simulated HTTP authentication and intercepted transport inspected serialized SDK output. Twelve application/SDK record types plus a synthetic partyIdentification fixture had matching declared types and required fields. Checked child links, distinct event IDs, order URL redaction and opt-out. MetadataUpdate remains an SDK-only exception.
- No Salesforce org access, upload validation, server acceptance, customer unification, campaign execution or production deployment is implied. Before rollout compare the published connector, inspect ingestion errors and test real consented decisions in a sandbox. Recheck lifecycle ownership if the hosted Beacon changes.
