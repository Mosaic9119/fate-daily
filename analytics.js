/* Fate Daily aggregate analytics — privacy-conscious, cookieless.
 *
 * Two layers, both name/count only — never birth data, email, sign,
 * question, or any free text. No cookies, no fingerprinting, no user IDs.
 *
 * 1. Cloudflare Web Analytics (enabled Automatic for fatedaily.app):
 *    Cloudflare injects its beacon and counts page views/visits. It has
 *    no custom-events API, so it cannot count funnel stages.
 * 2. Funnel stages: the four stages below are POSTed name-only to the
 *    fate-daily-verify Worker's /event endpoint. They are counted ONLY
 *    once an Analytics Engine binding named EVENTS is added to that
 *    Worker; until then /event returns 501 and nothing is counted.
 *    We do not fake counts.
 */
(function () {
  "use strict";
  var EVENT_ENDPOINT = "https://fate-daily-verify.fatedailyapp.workers.dev/event";
  /* Only these stages leave the device, name only. */
  var SENT = {
    comparison_complete: 1, paid_offer_click: 1,
    checkout_start: 1, purchase_success: 1
  };
  var ALLOWED = {
    funnel_landing: 1, funnel_start: 1, verdict_complete: 1,
    verdict_viewed: 1, verdict_send: 1, recipient_complete: 1,
    checkout_click: 1, pay_intent: 1, capture_intent: 1,
    comparison_complete: 1, paid_offer_click: 1, checkout_start: 1,
    purchase_success: 1
  };
  var lastSent = {}; /* dedupe double-fires (funnel + paid.js) within 2s */

  function event(name) {
    if (!SENT[name]) return;
    if (typeof fetch === "undefined") return;
    var now = Date.now();
    if (lastSent[name] && now - lastSent[name] < 2000) return;
    lastSent[name] = now;
    try {
      /* text/plain body = CORS-simple request, no preflight, no cookies. */
      fetch(EVENT_ENDPOINT, {
        method: "POST", body: name, keepalive: true,
        headers: { "content-type": "text/plain" }, credentials: "omit"
      }).catch(function () { /* analytics never breaks the page */ });
    } catch (e) { /* ignore */ }
  }

  var api = { event: event, enabled: true, allowed: Object.keys(ALLOWED),
    sent: Object.keys(SENT), endpoint: EVENT_ENDPOINT };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.FateAnalytics = api;
})();
