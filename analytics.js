/* Fate Daily aggregate analytics — privacy-conscious, cookieless.
 *
 * Cloudflare Web Analytics is free and cookieless, but it has no custom
 * events API: it counts page views (including SPA route changes) only.
 * So funnel stages are counted as virtual page views under /event/<name>
 * via history.pushState, which the Cloudflare beacon records as a page
 * view of that path, then the real URL is restored immediately.
 * Only the stage name is sent — never birth data, email, sign, question,
 * or any free text. No cookies, no fingerprinting, no user IDs.
 *
 * TO ENABLE (no spend, existing Cloudflare account for fatedaily.app):
 *   Cloudflare dashboard -> Analytics & Logs -> Web Analytics ->
 *   Add a site -> fatedaily.app.
 *   - If the zone is proxied (orange cloud), choose Automatic setup:
 *     Cloudflare injects the beacon itself; leave TOKEN empty below and
 *     set AUTOMATIC = true so funnel stages are counted too.
 *   - If DNS-only, choose manual setup, copy the site token from the
 *     snippet Cloudflare shows, and paste it into TOKEN below.
 * Until one of those is done this file sends nothing anywhere.
 */
(function () {
  "use strict";
  var TOKEN = "";        /* paste Cloudflare Web Analytics site token here */
  var AUTOMATIC = false; /* true only if Automatic setup is on in Cloudflare */
  /* Stage counting via virtual /event/<name> page views is OFF by default:
   * it adds a browser-history entry per stage. Turn on only if aggregate
   * starts/completions/checkout clicks are worth that trade-off; plain
   * page-view/visit/referrer counts work without it. */
  var STAGE_PAGEVIEWS = false;

  var ALLOWED = {
    funnel_landing: 1, funnel_start: 1, verdict_complete: 1,
    verdict_viewed: 1, verdict_send: 1, recipient_complete: 1,
    checkout_click: 1, pay_intent: 1, capture_intent: 1,
    comparison_complete: 1, paid_offer_click: 1, checkout_start: 1
  };

  if (TOKEN && typeof document !== "undefined") {
    var s = document.createElement("script");
    s.defer = true;
    s.src = "https://static.cloudflareinsights.com/beacon.min.js";
    s.setAttribute("data-cf-beacon", JSON.stringify({ token: TOKEN, spa: true }));
    document.head.appendChild(s);
  }

  function event(name) {
    if (!ALLOWED[name]) return;
    if (!STAGE_PAGEVIEWS) return;
    if (!TOKEN && !AUTOMATIC) return; /* not enabled: send nothing */
    if (typeof history === "undefined" || !history.pushState) return;
    try {
      var here = window.location.pathname + window.location.search + window.location.hash;
      history.pushState(null, "", "/event/" + name);
      /* Restore on the next tick so the beacon records the stage path. */
      setTimeout(function () {
        try { history.replaceState(null, "", here); } catch (e) { /* ignore */ }
      }, 50);
    } catch (e) { /* analytics never breaks the page */ }
  }

  var api = { event: event, enabled: !!(TOKEN || AUTOMATIC), allowed: Object.keys(ALLOWED) };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.FateAnalytics = api;
})();
