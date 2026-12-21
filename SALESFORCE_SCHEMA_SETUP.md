# ZenKart • Web Connector and Data 360 verification

## D. Upload or update the schema

| File | Destination | Purpose |
| --- | --- | --- |
| [salesforce/sitemap.js](salesforce/sitemap.js) | Website connection → Sitemap | Executable browser rules. Follow [Sitemap Builder lab A–C](SALESFORCE_SITEMAP_SETUP.md). |
| [web-connector-schema.json](web-connector-schema.json) | Website connection → Schema | Definitions for 13 records. |
| [zenkart-products.csv](zenkart-products.csv) | Separate file-upload Data Stream | 36 products, keyed by productId. |

1. Run `node scripts/test-salesforce.mjs` and `node scripts/export-products.mjs --check`. Confirm the correct org and data space. Keep a copy of the active schema and existing mappings.
2. Go to **Setup → Data 360 Setup (Data Cloud Setup) → Configuration → Websites & Mobile Apps → ZenKart Website connection → Schema → Upload Schema**. Select the JSON file. For an already configured connection compare the existing fields first. If identical, no replacement is needed. Use the schema upload/update action available on that same record for supported additions. If the action is unavailable or a change would replace a mapped key or remove fields, stop and check permissions and the org's allowed changes. Do not recreate the connector.
3. Inspect the preview before saving. Expect **7 Engagement and 6 Profile** definitions. Each Engagement has required Text `eventId` as its single primary key. Each Profile has required Text `deviceId` as its single primary key. Every record has category, eventType, dateTime (DateTime), sessionId, deviceId and eventId. Numeric fields include amounts, price, quantity, resultCount and pageView. Compare the exact required flags with the JSON.
4. Verify optional Text `interactionName` on both child records, required numeric line quantities, required parent links, optional custom quantity, fullName and email. Do not rename fields or convert postal codes or phone numbers to Number. Save after review. Reopen the connection to confirm the expected records and fields. Schema Required, missing objects or field errors call for checking the connection, uploaded file, field types and permissions.
5. Review the generated or existing Data Streams before creating anything. If new fields do not appear downstream, check stream field selection, schema refresh support, DLO columns and downstream mapping.

## E. Event and resolver worksheet

Use **Configure → Resolvers** and **Events** in the [Builder lab](SALESFORCE_SITEMAP_SETUP.md). Bind the values below in a practice draft. The reviewed upload enriches missing custom page fields and matching catalogue attributes through `global.onActionEvent`. React sends the following business actions. Publishing additional listeners for the same actions causes duplicates.

| Engagement event | Source / resolver | Connector fields |
| --- | --- | --- |
| Page View; Home Page View; Product Listing View; View Bag | Committed eligible route, html page type and normalized URL | zenkartInteraction → interactionName, pageType, pageUrl |
| Category View | Explore category from `main[data-sf-category]` | zenkartInteraction → productCategory plus common page fields |
| Search | Debounced application search, numeric result count and matching text only | zenkartInteraction → resultCount, optional searchKeyword |
| Product Click; Related Product Click; Wishlist Add; Wishlist Remove | Clicked product or successfully updated wishlist item | zenkartInteraction → productId, productName, productCategory, productUrl, price, currency |
| Affiliate Click | PDP product plus retailer from catalogue | Same product fields plus retailer. No purchase. |
| View Catalog Object | Product Detail, valid main product, object type Product | catalog → interactionName, id, type, attributeName, attributeCategory, attributePrice, attributeCurrency, attributeUrl |
| Add To Cart; Remove From Cart | Successful cart mutation, SDK lineItem | cart → interactionName. cartItem → cartEventId, catalogObjectId, catalogObjectType, price, currency, quantity, interactionName |
| Bag Quantity Updated | Confirmed absolute quantity | zenkartInteraction → productId, quantity |
| Begin Checkout | Nonempty checkout total | zenkartInteraction → price, currency |
| Purchase | Created order response, never a raw click | order → interactionName, orderId, orderTotalValue, orderCurrency. orderItem → orderEventId and the same item fields as cartItem |
| Order Cancelled; Customer Registration; Customer Login; Customer Logout | Completed server action | zenkartInteraction → interactionName, pageType, pageUrl. No order ID on custom cancellation. |
| Consent change | SDK consent update | consentLog → provider ZenKart, purpose Tracking, status |

A product visit emits Page View and View Catalog Object. Filter-only URL changes can reevaluate matches without another page count. `pageView` is optional SDK metadata. A custom interaction named Page View is not proof that the numeric field is set.

| Profile record | Source and permissions | Payload fields |
| --- | --- | --- |
| identity | Anonymous marker from SDK under tracking | isAnonymous, normalized to Text |
| zenkartProfile | Permitted registration, login, details save or newly permitted profile | fullName, email |
| contactPointEmail | Same profile gate | email |
| contactPointPhone | Additional contact permission, registration or details save | phoneNumber |
| contactPointAddress | Additional contact permission, saved address | addressLine1, city, stateProvince, postalCode, country |
| partyIdentification | No live app emitter. Synthetic test only. | IDName, IDType, userId |

Profile payloads use `user.attributes.eventType` plus the listed fields. Never configure a form scraper for identity, credentials or address data. Device ID groups browser activity, and cannot prove customer identity. A shipping recipient may be someone else. Keep Identity Resolution unchanged.

### Event ownership and consent

All business rows above require tracking. The SDK can still send consent metadata on withdrawal. In `src/services/analytics.js`, React supplies the interaction name, pageType and pageUrl for custom interactions. The sitemap fills only missing page fields from the document and missing Product name, category, price, currency and URL from the same product ID. It supplies no cart, order, profile or contact fields. The SDK serializes standard events and parent links. Count Purchase on the order record only, even if a line also carries the name.

| Source under src/ | Trigger |
| --- | --- |
| App.jsx and services/analytics.js | Committed route, page context, catalogue view and newly granted profile sharing |
| pages/Explore.jsx, components/ProductCard.jsx and pages/ProductDetails.jsx | Category, search, product card, related card and retailer actions |
| services/wishlist.js and services/cart.js | Confirmed wishlist and bag mutations |
| pages/Commerce.jsx | Checkout, successful response with `created` for Purchase, successful cancellation |
| pages/Account.jsx and pages/Profile.jsx | Authentication, profile save and address save |

Email shares the profile permission. Phone and address also require contactDetails. The pre-send filter masks order details and strips account, login and registration queries from source and referrer URLs, including encoded return routes. This does not change the browser route or remove the required orderId from the purchase.

## F. Verify transmission

1. Turn off Builder injection. Open DevTools → Network, preserve the log, filter for `/web/events/` and use synthetic data. Reject optional cookies. Expect no optional interactions. Beacon download is separate from tracking.
2. Enable tracking only via footer Cookie Settings. Browse Home → Explore → a product. In request payloads inspect `events[]` by eventType and interactionName. Expect one custom Page View per eligible visit, one product view on the PDP, no profile contact values. Inspect `sourceUrl` for redaction on order details. A repeated page count suggests extra injected scripts or another listener.
3. Use a synthetic account. Grant profile permission, then separately allow contact details and save a test address. Check email versus phone/address permission boundaries. Withdraw tracking, navigate and check that optional events stop. An opt-out log is expected. SDK-generated `MetadataUpdate` can accompany consent. It is outside the 13 app records. Check ingestion diagnostics before adding anything.
4. Add and remove an item. Place a demonstration order with two different products and three total units. Expect one purchase parent, two item rows and the correct sum of unit prices times quantities. Record test event IDs and the timestamp privately. Do not share raw customer payloads. A missing request suggests blocked scripts, consent, wrong hostname or SDK initialization. For rejected requests check the response, configured connection and schema.

## G. Verify ingestion and mappings

1. **Data 360 app → Data Streams → relevant Website stream → Refresh History**. Select the intended data space. Check status, incoming counts, processing times and errors. Website ingestion streams asynchronously. A browser success response alone does not prove row ingestion.
2. **Data 360 → Data Explorer**. Choose the Data Lake Object and inspect the connector's engagement and profile DLOs. Locate the synthetic eventId and time. Verify child cartEventId = cart.eventId and orderEventId = order.eventId. Business orderId is separate. Missing rows warrant checking time range, data space, selected objects, key types and rejected rows.
3. Open the stream's mapping view and review source fields and target DMOs. Check Product Browse Engagement, Shopping Cart Engagement, Product Order Engagement and Sales Order Product Engagement relationships. Confirm the Product key and qualifiers. Check any separate transactional Sales Order and Sales Order Product mappings independently. Do not assume a web purchase creates transactional objects.
4. For the master, choose **Data Streams → New → File Upload** where available, select the CSV, review UTF-8 headers and use Text productId as key, Number price and Text for other fields. Validate 36 distinct rows. Map productId to Goods Product `ssot__Id__c` and productName to `ssot__Name__c`. Resolve category IDs before relationship mapping. Review price, currency and URL targets against the org's model. The catalog engagement is not the master.
5. In Data Explorer select each mapped DMO and confirm the expected test records and joins. Inspect Individual and contact-point relationships separately. Do not change unification rules for this exercise. Record browser transmission, DLO receipt, DMO mapping and decision delivery as separate outcomes.

## Local regression checks

Run `node --check salesforce/sitemap.js`, `node scripts/test-salesforce.mjs`, `node scripts/export-products.mjs --check` and `npm run build`. The registration test intentionally rejects the first attempt. For optional full output checks pass a private JSON array of synthetic serialized SDK events as the test script's first argument. Include all 13 types, with a synthetic partyIdentification fixture, and parent events for all items. Never commit a customer capture.

References: [Salesforce schema upload](https://help.salesforce.com/s/articleView?id=mktg.persnl_qs_upload_an_event_schema.htm&language=en_US&type=5), [SDK event translation](https://developer.salesforce.com/docs/data/salesforce-interactions-sdk/guide/c360a-api-translating-sdk-events-to-web-connector-schemas.html), [stream monitoring](https://help.salesforce.com/s/articleView?id=data.c360_a_data_stream_schedule.htm&language=en_US&type=5), [Goods Product](https://developer.salesforce.com/docs/data/data-cloud-dmo-mapping/guide/c360dm-goods-product-dmo.html).

## Release verification

The schema from revision f573b04 passed validation against locally serialized test records for all 13 record types, including optional child interactionName fields and both parent links. The partyIdentification sample is synthetic. Confirm connector acceptance in Setup and inspect ingested parent and child rows in Data Explorer after rollout.
