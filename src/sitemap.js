
/**
 * ZenKart - Salesforce Personalization Sitemap
 * File: src/sitemap.js
 *
 * Responsibilities:
 * - Register Salesforce Sitemap after SDK initialization.
 * - Match ZenKart page types.
 * - Reinitialize Sitemap on SPA hash navigation.
 *
 * Event tracking and consent are handled by analytics.js.
 * Do not add duplicate Page View, Product View, or Cart events here.
 */

(function () {
  "use strict";

  const READY_FLAG = "__ZENKART_SI_READY__";
  const REGISTERED_FLAG = "__ZENKART_SITEMAP_REGISTERED__";
  const READY_EVENT = "zenkart:sf-sdk-ready";

  function getSalesforceInteractions() {
    return (
      window.getSalesforceInteractions?.() ??
      window.SalesforceInteractions
    );
  }

  function registerZenKartSitemap() {
    const SI = getSalesforceInteractions();

    if (!SI || typeof SI.initSitemap !== "function") {
      console.warn("[ZenKart] Salesforce Sitemap SDK is unavailable.");
      return false;
    }

    if (window[REGISTERED_FLAG]) {
      return true;
    }

    const sitemapConfig = {
      global: {
        listeners: [],
        onActionEvent: (actionEvent) => actionEvent,
      },

      pageTypes: [
        // 1. Home Page
        {
          name: "Home Page",
          contentZones: [
            { name: "home_hero_banner", selector: "#home-hero-banner" },
            { name: "home_featured_products", selector: "#home-featured-products" },
          ],
          isMatch: () =>
            ["", "#", "#/"].includes(window.location.hash.split("?")[0]),
        },

        // 2. Wishlist
        {
          name: "Wishlist",
          isMatch: () => {
            const hash = window.location.hash;
            const params = new URLSearchParams(
              hash.split("?")[1] || ""
            );

            return (
              hash.startsWith("#/explore") &&
              params.get("saved") === "wishlist"
            );
          },
        },

        // 3. Shopping Bag
        {
          name: "Shopping Bag",
          isMatch: () => {
            const hash = window.location.hash;
            const params = new URLSearchParams(
              hash.split("?")[1] || ""
            );

            return (
              hash.startsWith("#/explore") &&
              params.get("saved") === "bag"
            );
          },
        },

        // 4. Product Detail
        {
          name: "Product Detail",
          contentZones: [{ name: "pdp_related_products", selector: "#pdp-related-products" }],
          isMatch: () =>
            /^#\/product\/[^?]+$/.test(
              window.location.hash.split("?")[0].replace(/\/+$/, "")
            ),
        },

        // 5. Explore
        {
          name: "Explore",
          isMatch: () => {
            const hash = window.location.hash;
            const params = new URLSearchParams(
              hash.split("?")[1] || ""
            );

            return (
              hash.startsWith("#/explore") &&
              !["wishlist", "bag"].includes(
                params.get("saved")
              )
            );
          },
        },

        // 6. Account
        {
          name: "Account",
          isMatch: () =>
            ["#/account", "#/login", "#/register"].includes(
              window.location.hash.split("?")[0].replace(/\/+$/, "")
            ),
        },

        // 7. About
        {
          name: "About",
          isMatch: () =>
            window.location.hash.startsWith("#/about"),
        },

        {
          name: "Checkout",
          isMatch: () => window.location.hash.split("?")[0].replace(/\/+$/, "") === "#/checkout",
        },
        {
          name: "Orders",
          isMatch: () => /^#\/orders(?:\/|\?|$)/.test(window.location.hash),
        },
      ],
    };

    let stopImplicitPageViews = () => {};
    try {
      const existing = SI.getSitemapConfig?.();
      if (existing?.pageTypes?.length || existing?.pageTypeDefault) return true;

      // React already sends the page view. Keep the deployed guard against an implicit duplicate.
      const beforeSend = SI.DataCloud?.CustomEvents?.OnBeforeEventSend;
      if (beforeSend) {
        const suppressImplicitPageView = (event) => {
          const action = event.detail?.actionEvent;
          if (action?.pageView === true && !action.interaction) event.preventDefault();
        };
        document.addEventListener(beforeSend, suppressImplicitPageView);
        stopImplicitPageViews = () => document.removeEventListener(beforeSend, suppressImplicitPageView);
      }
      Promise.resolve(SI.initSitemap(sitemapConfig)).catch((error) => {
        stopImplicitPageViews();
        window[REGISTERED_FLAG] = false;
        console.error("[ZenKart] Sitemap registration failed:", error);
      });

      window[REGISTERED_FLAG] = true;

      console.info("[ZenKart] Sitemap registered successfully.");

      return true;
    } catch (error) {
      stopImplicitPageViews();
      console.error(
        "[ZenKart] Sitemap registration failed:",
        error
      );

      return false;
    }
  }

  // Register only after analytics.js initializes the SDK.
  if (window[READY_FLAG]) {
    registerZenKartSitemap();
  } else {
    window.addEventListener(
      READY_EVENT,
      registerZenKartSitemap,
      { once: true }
    );
  }

  // Reevaluate page types when the React hash route changes.
  window.addEventListener("hashchange", () => {
    if (!window[REGISTERED_FLAG] || !window.__ZENKART_TRACKING__) return;

    const SI = getSalesforceInteractions();

    if (typeof SI?.reinit === "function") {
      Promise.resolve().then(() => SI.reinit()).catch(() => {});
    }
  });
})();
