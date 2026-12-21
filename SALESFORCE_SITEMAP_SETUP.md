# ZenKart • Salesforce-managed sitemap lab

Use the Chrome extension to build and test your configuration. The reviewed upload is [salesforce/sitemap.js](salesforce/sitemap.js), a classic JavaScript file executed by the Website Connector Beacon. It contains no imports, catalogue copy, SDK initialization or event send calls. Uploading this file does not populate a Builder project or prove ingestion.

## A. Check the connection and isolate practice

1. In Salesforce open **Setup → Data 360 Setup** (also labelled Data Cloud Setup) **→ Configuration → Websites & Mobile Apps → your ZenKart Website connection**. Note the connector, data space, schema status and published script URL. Save copies of the existing sitemap and schema before editing. A mobile connection or the wrong org will give different controls.
2. Compare that URL with the single asynchronous Beacon in [index.html](index.html). In Chrome DevTools → Network, disable cache, reload and find `c360a.min.js`. Expect one successful script request. Check its response near `SITEMAP AND INIT`. At inspection the published block contained `void 0;` only. A missing request suggests a blocker or mismatched script. A 200 response alone proves neither registration nor event delivery.
3. Use a sandbox connection, synthetic data and this branch's build for practice. Use `npm run build`, `npm run db:local`, then `npm run preview`. Local D1 does not isolate Salesforce. For sandbox use the sandbox-provided script in a disposable checkout. Verify allowed domains and remove any extension injections before a clean production test.
4. **Cutover matters.** Live baseline f573b04 owns a React sitemap and does not publish the new readiness signal. This branch removes that owner. Coordinate a separately approved app rollout and sitemap publication. If the app is upgraded while the CDN still contains `void 0;`, app events continue but no sitemap is registered. If the upload goes first, it waits for this branch's signal. Roll back the pair together if needed.

### Local verification before upload

1. Run `node --check salesforce/sitemap.js` for classic script syntax and `node scripts/test-salesforce.mjs` for simulated SDK failure, retry, consent and navigation. These cannot validate Salesforce upload acceptance.
2. For the optional Chromium run, build and initialize local D1 as above and start `npm run preview -- --port 8799`. In another terminal run `node scripts/test-managed-browser.mjs "<saved placeholder c360a.min.js>" "<playwright-core/index.mjs>" "<Chromium executable>"` with local file paths. This requires the reviewed Beacon containing the placeholder, plus a separately installed Playwright Core and compatible browser. It substitutes the upload in memory, intercepts off-site requests and creates synthetic account and order data in local D1. It does not modify the CDN.
3. Verify acceptance separately in the Website Connection after upload. Then verify execution with the published Beacon on a fresh page with the matching app release. A second injection in the same window reuses the existing wrapper and does not replace its configuration.

The app signals readiness after SDK initialization and tracking opt-in. The wrapper allows one timed retry after failure. A later route, readiness signal or repeat evaluation can retry a failed registration. While a promise is pending, only the latest committed route needs replay. The examined Beacon returns immediately from `reinit()` and performs work internally. Wait for the expected `getSitemapResult()?.matchedConfig` in Debug before judging a transition. The wrapper cannot cancel work already started inside the SDK.

## B. Configure → Inject → Debug → Review & Download

### Configure

1. Activate the store tab. Chrome **Extensions → Salesforce Data 360 Sitemap Builder**. Keep that page active. Start a blank project for manual practice. If your version offers **Advanced → Import Existing Sitemap**, treat import as a convenience. Arbitrary JavaScript closures, lifecycle code and custom resolvers may not round-trip.
2. **Settings** — choose the intended data space and temporary debug logging. Avoid a second automatic URL watcher or another SDK initializer. **Consent Management** — inspect the existing controls. Use Advanced Setup to practise selectors in the test project. The application owns the real consent update. Never wire Save Preferences as unconditional opt-in.
3. **Page Types** — add these nine names. Use hash-aware conditions, or a custom predicate matching the supplied script if URL controls only expose pathname. Ignore trailing slashes, case-fold the route portion only and read parameters after the hash's question mark. A server pathname of `/` is insufficient.

| Name | Condition and positive test |
| --- | --- |
| Home Page | Bare domain, `#/` or `#/?section=trending` |
| Wishlist | Exact `#/explore` and first `saved` value equals `wishlist` |
| Shopping Bag | Exact `#/explore` and first `saved` value equals `bag` |
| Product Detail | `#/product/airpods?ref=lab`. One ID segment must equal the rendered main product ID, case-sensitive. |
| Explore | Exact `#/explore` without either saved mode, including `?category=Watches` |
| Account | `#/account`, `#/login`, `#/register`, including registration query variants |
| About | Exact `#/about` including `?section=affiliate` |
| Checkout | Exact `#/checkout` |
| Orders | `#/orders` or one UUID v4 detail segment. Use a synthetic order from history. The exact regex is in the upload. |

Reject `#/explore-more`, `#/about123`, `#/product/missing`, `#/product/AIRPODS` and `#/orders/123`. The sign-in gate can match a route without producing a customer bag or checkout view.

4. **Content zones** — on the matching page type add each name and CSS selector. Inspect the mounted page and confirm one match using `document.querySelectorAll(selector).length`. The related grid needs a valid product with related items.

| Page | Name | Selector |
| --- | --- | --- |
| Home Page | `home_hero_banner` | `#home-hero-banner` |
| Home Page | `home_featured_products` | `#home-featured-products` |
| Product Detail | `pdp_related_products` | `#pdp-related-products` |

5. **Resolvers** — create reusable values with the names below as local labels. Select the DOM element and read its attribute. Preview each result before binding. Cast numeric strings to numbers. Never take the first product card as the current PDP. Blank values on a different route are expected.

| Resolver | Element | Attribute / value |
| --- | --- | --- |
| Page type, page URL | `html` | `data-sf-page-type`, `data-sf-page-url`. Use the normalized URL, never raw order IDs. |
| Product ID, name, category | `main.product-detail[data-sf-product-id]` | `data-sf-product-id`, `data-sf-product-name`, `data-sf-product-category` |
| Price, currency, URL | Same main element | `data-sf-price` as Number, `data-sf-currency`, `data-sf-product-url` |
| Clicked item | Closest `[data-sf-product-id]` to `[data-sf-action="productClick"]` or `[data-sf-action="relatedProductClick"]` | Same product attributes where present. App closures supply the actual clicked product even outside cards. |
| Category, count | `main[data-sf-category]`, `[data-sf-result-count]` | `data-sf-category`, numeric `data-sf-result-count` |
| Search | `[data-sf-search="catalogue"]` | Inspect with synthetic terms only. The app omits unmatched search text. |
| Bag items | `[data-sf-bag-items]` | Parse the attribute as JSON. Use each productId, price, currency and quantity. |

6. **Events** — use the event matrix in [the schema guide](SALESFORCE_SCHEMA_SETUP.md). For a concrete Builder exercise select Product Detail, create a catalogue view using the available catalogue interaction, bind object type to Product and object ID to Product ID. Bind name, category, price, currency and URL from the PDP resolvers. On Explore practise a custom listing event with the page resolvers. Preview the resolved event and compare the expected fields. If a control cannot express a transformation, preserve the equivalent custom JavaScript in the reviewed file.
7. **Avoid duplicate sends.** Practise event triggers in a disposable draft with network delivery blocked or a dedicated sandbox without the app emitters. Remove practice send triggers before combining the draft with ZenKart. The release file uses `global.onActionEvent` to fill missing page and matched catalogue attributes on existing events. It has no click listeners or page-load interactions. Only the app knows when a server mutation succeeded. Do not scrape customer forms or generate Purchase on a button click.

### Inject

Use **Inject** on the test tab with a single candidate sitemap. Test the Builder draft separately from any already active upload. Reload to clear a prior test and check the active tab if changes seem absent. Consent selectors are `#consent-accept-all`, `#consent-reject-optional`, `#consent-manage-preferences`, `#consent-save-preferences` and `#consent-settings-footer`. Start opted out, then allow tracking. Profile and contact details require additional permissions. Analytics is independent.

### Debug

Open **Debug** and the browser console. Navigate using real links and Back/Forward. In the branch plus upload test, inspect the current SDK without calling init:

```js
const si = window.getSalesforceInteractions?.() ?? window.SalesforceInteractions
si?.getSitemapConfig?.()?.pageTypes?.map(p => p.name)
si?.getSitemapResult?.()?.matchedConfig?.name
document.documentElement.dataset.sfPageType
```

Expect nine types and one matching type per supported URL after evaluation. The router already handles hashchange. After DOM commit it signals `zenkart:route-committed`. Analytics signals `zenkart:tracking-changed` after successful SDK init and on tracking changes. The uploaded file reads `window.__zenkartTrackingReady`, registers once and calls `reinit()` on changed hashes. These signals are ZenKart hooks. They are not Salesforce API methods. Withdrawal stops reevaluation and optional sends. Regrant evaluates the current route. Missing hooks indicate a baseline mismatch. Double views suggest an injected draft, duplicate SDK script or extra send trigger.

### Review & Download

Open **Review & Download**, inspect the nine rules, three zones, resolver results, events and schema, and download the generated artifacts separately. Diff the JavaScript against the reviewed upload. Keep your Builder export for practice. Preserve the readiness wrapper, consent gate, product validation, resolver and SPA behavior when reconciling changes. Never publish a second `init()`, an unconditional tracking grant, extra Page View or second watcher. Do not replace the 13-record schema blindly with a generated subset.

## C. Upload or replace

1. In **Data 360 Setup → Configuration → Websites & Mobile Apps → ZenKart → Sitemap**, choose **Upload** for an empty slot or **Upload → Replace Sitemap** for an existing one. Select the reviewed `salesforce/sitemap.js` file, click **Open**, then complete the displayed save/publish confirmation. Use [the schema guide](SALESFORCE_SCHEMA_SETUP.md) for the separate JSON upload.
2. Wait for publication, disable extension injection and reload with cache disabled. Inspect the script response for `__zenkartManagedMap` instead of the placeholder. A stale response suggests CDN delay or a different connection. Repeat Debug and the network and ingestion checks in the schema guide. An uploaded JavaScript file alone does not create campaigns, train recommendations or import a Builder project.

Salesforce references: [Website Connector](https://help.salesforce.com/s/articleView?id=mktg.persnl_qs_configure_website_connector.htm&language=en_US&type=5), [Builder launch](https://help.salesforce.com/s/articleView?id=mktg.persnl_qs_sitemap_bldr_launch.htm&language=en_US&type=5), [tabs](https://help.salesforce.com/s/articleView?id=mktg.persnl_qs_sitemap_bldr_tabs.htm&language=en_US&type=5), [modes](https://help.salesforce.com/s/articleView?id=mktg.persnl_qs_sitemap_bldr_modes.htm&language=en_US&type=5), [SDK initialization and reinit](https://developer.salesforce.com/docs/data/salesforce-interactions-sdk/guide/c360a-api-initialization.html).

## Release verification

The upload file reviewed at Git revision da8aad9 passed the isolated Chromium run across nine page types, three rendered zones and 36 product routes. After publishing the app, compare the served bundle with the release build. After uploading the sitemap, confirm the published Beacon contains the wrapper and inspect the matched page in Builder Debug.
