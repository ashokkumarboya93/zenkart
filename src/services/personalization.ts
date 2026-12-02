import type { EventParameters } from './analytics'

// TODO: Add the official Salesforce Marketing Cloud Personalization Web SDK and
// approved dataset configuration here after consent and event mappings are agreed.
export const personalization = {
  trackPageView(_page: EventParameters) {},
  trackProductView(_product: EventParameters) {},
  trackCategoryView(_category: EventParameters) {},
  trackSearch(_search: EventParameters) {},
  trackAffiliateClick(_product: EventParameters) {},
}
