/* Fate Daily — the landing gate.
 *
 * Mosaic's ruling (Dec 31, 2026, 20:16 CST): "They have a page as
 * soon as you click the link that directs you to creating a
 * account" — like Facebook and Instagram, opening the link puts a
 * signed-out visitor ON the create-account / log-in page first; the
 * hero buttons alone were not the pattern. So the bare root
 * landing (fatedaily.app/ — the bio link) sends a signed-out
 * visitor straight to the account entry page (account.html, whose
 * create box leads), and a signed-in member opening / goes
 * straight into the app, untouched.
 *
 * The decision rides on the same side-effect-free status check the
 * whole app uses (the services Worker's /account/auth/status, the
 * fd_forum HttpOnly cookie), preferring the same-site /api door on
 * fatedaily.app and falling back to the workers.dev origin — the
 * probe session.js and account.js already run. The rules are
 * strict, because a gate that misfires is worse than no gate:
 *
 *   - Only the bare landing is gated: path / or /index.html, no
 *     app hash (#verdict, #daily, #chart, #free … are deep links
 *     into the app and behave exactly as before), no query string
 *     (a query is a flow return, not a cold landing).
 *   - Only a DEFINITIVE signed-out answer redirects. Signed in,
 *     a slow answer (the probe is raced against a timeout), a
 *     failed answer, or anything ambiguous leaves the visitor on
 *     the app — on any doubt, show the app, not a wall. The page
 *     is never held blank waiting for the answer; the probe starts
 *     in <head>, before the body parses, so the decision normally
 *     lands before the hero paints.
 *   - A one-shot bypass (sessionStorage, set by account.js in the
 *     moment it sends a freshly signed-in member into the app)
 *     keeps a cookie the status check somehow cannot see from
 *     bouncing that member straight back to the entry page.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(root);
  else root.FateGate = factory(root);
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";

  var SERVICES_URL = "https://fate-daily-services.fatedailyapp.workers.dev";
  var TIMEOUT_MS = 1500;
  var BYPASS_KEY = "fd_gate_pass";

  /* ---------- pure helpers (unit-tested in gate.test.js) ---------- */

  /* The bare landing: the root path, at the top of the page, with
   * nothing in the query. "#top" is the logo's own anchor for the
   * top of the home page — the landing itself; every other hash
   * names a place inside the app and is left alone. */
  function isLanding(loc) {
    if (!loc) return false;
    var path = String(loc.pathname || "");
    if (path !== "" && path !== "/" && !/\/index\.html$/.test(path)) return false;
    if (String(loc.search || "") !== "") return false;
    var hash = String(loc.hash || "");
    return hash === "" || hash === "#" || hash === "#top";
  }

  /* The whole decision, in one place: "account" only on a
   * definitive signed-out payload; "stay" for signed-in and for
   * every ambiguous shape (null, malformed, a payload without the
   * flag). Doubt shows the app. */
  function decide(data) {
    return data && data.signed_in === false ? "account" : "stay";
  }

  var api = {
    SERVICES_URL: SERVICES_URL, TIMEOUT_MS: TIMEOUT_MS,
    BYPASS_KEY: BYPASS_KEY, isLanding: isLanding, decide: decide
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.FateGate = api;

  /* ---------- browser boot (skipped under Node tests) ---------- */
  if (typeof document === "undefined" || typeof fetch === "undefined" ||
      typeof location === "undefined") return api;

  function takeBypass() {
    try {
      var s = root && root.sessionStorage;
      if (s && s.getItem(BYPASS_KEY) === "1") {
        s.removeItem(BYPASS_KEY);
        return true;
      }
    } catch (e) { /* storage unavailable — the probe still decides */ }
    return false;
  }

  function statusVia(url) {
    return fetch(url, { method: "GET", credentials: "include" })
      .then(function (r) {
        var ct = r.headers.get("content-type") || "";
        if (r.status === 404 || ct.indexOf("application/json") < 0) return null;
        return r.json().catch(function () { return null; });
      })
      .catch(function () { return null; });
  }

  /* The status answer: on fatedaily.app the /api door is tried
   * first and its answer IS the status (the probe session.js runs,
   * minus the second fetch); a static-host 404 or a non-JSON
   * answer falls back to the workers.dev origin. */
  function probeStatus() {
    if (/(^|\.)fatedaily\.app$/.test(location.hostname || "")) {
      return statusVia("/api/account/auth/status").then(function (d) {
        return d || statusVia(SERVICES_URL + "/account/auth/status");
      });
    }
    return statusVia(SERVICES_URL + "/account/auth/status");
  }

  function boot() {
    if (!isLanding(location)) return;
    if (takeBypass()) return;
    var done = false;
    var timer = setTimeout(function () { done = true; }, TIMEOUT_MS);
    probeStatus().then(function (data) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (decide(data) === "account") {
        try { location.replace("account.html"); } catch (e) { /* stay */ }
      }
    }).catch(function () { /* any doubt: the app, untouched */ });
  }

  boot();
  return api;
});
