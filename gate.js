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
 *     into the app and behave exactly as before). The query is
 *     judged by classifyQuery: no query, or a query of nothing
 *     but click tags (fbclid, igsh, utm_… — the tags other
 *     platforms staple onto a tapped link; Perplexity's catch,
 *     Dec 31, 2026, that a tagged link slipped the gate), is the
 *     same cold landing; a payment return (the checkout's
 *     session_id parameter) is NEVER gated; any other parameter
 *     (the funnel's ?sign= / ?focus= / ?from= …) is a flow link
 *     into the app and is left alone.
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
 *   - The guest door (Mosaic's ruling, Dec 31, 2026, 20:49 CST):
 *     the entry page's "Look around first" link — and its "Back
 *     to Fate Daily" footer link — set a plain fd_guest=1 session
 *     cookie on the way into the app. A landing carrying it is a
 *     visitor who already made that choice on the entry page, so
 *     the gate stands aside; a fresh browser session (no cookie)
 *     lands on the entry page first again. The edge gate in the
 *     services Worker honors the same cookie, so the two layers
 *     agree.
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

  /* The checkout's return signature (paid.js / the verify
   * Worker): Stripe's success redirect carries
   * session_id={CHECKOUT_SESSION_ID} — today to reading.html, but
   * the parameter is what marks a payment return wherever it
   * lands, and a payment return is never gated: a returning buyer
   * must never be bounced to sign-up. The shape is the one paid.js
   * itself accepts (cs_ plus word characters). The cancel return
   * is /#pricing — a hash, which isLanding already treats as a
   * place inside the app. */
  var SESSION_ID_RE = /^cs_[A-Za-z0-9_]+$/;

  /* Click tags: parameters other platforms staple onto a tapped
   * link (Instagram appends fbclid / igsh…, ad networks their
   * own). They say where a tap came from, nothing about where it
   * is going, so the gate decision ignores them: a tagged root
   * link is the same cold landing as a clean one. */
  var TRACKING_PARAMS = {
    fbclid: 1, igsh: 1, igshid: 1, gclid: 1, dclid: 1, msclkid: 1,
    ttclid: 1, twclid: 1, mc_cid: 1, mc_eid: 1, li_fat_id: 1
  };
  function isTrackingParam(name) {
    return TRACKING_PARAMS[name] === 1 || name.indexOf("utm_") === 0;
  }

  /* A minimal query parser (name/value pairs, in order) — the
   * gate runs in the page, in tests, and in sandboxes that do not
   * all offer URLSearchParams. */
  function parseQuery(search) {
    var out = [];
    var s = String(search || "");
    if (s.charAt(0) === "?") s = s.slice(1);
    if (!s) return out;
    var parts = s.split("&");
    for (var i = 0; i < parts.length; i++) {
      if (!parts[i]) continue;
      var eq = parts[i].indexOf("=");
      var name = eq < 0 ? parts[i] : parts[i].slice(0, eq);
      var value = eq < 0 ? "" : parts[i].slice(eq + 1);
      try { name = decodeURIComponent(name.replace(/\+/g, " ")); } catch (e) { /* keep raw */ }
      try { value = decodeURIComponent(value.replace(/\+/g, " ")); } catch (e) { /* keep raw */ }
      out.push([name, value]);
    }
    return out;
  }

  /* The query's verdict for the gate: "return" (a payment return —
   * hands off, whatever else rides along), "landing" (no query,
   * or nothing but click tags), or "flow" (any other parameter —
   * a deep link into the app, left alone). */
  function classifyQuery(search) {
    var pairs = parseQuery(search);
    var i;
    for (i = 0; i < pairs.length; i++) {
      if (pairs[i][0] === "session_id" && SESSION_ID_RE.test(pairs[i][1])) {
        return "return";
      }
    }
    for (i = 0; i < pairs.length; i++) {
      if (!isTrackingParam(pairs[i][0])) return "flow";
    }
    return "landing";
  }

  /* The guest door's cookie, read from a Cookie header or a
   * document.cookie string: fd_guest=1, exactly — any other value
   * is not the choice the entry page records. */
  function hasGuestCookie(cookie) {
    var parts = String(cookie || "").split(";");
    for (var i = 0; i < parts.length; i++) {
      var eq = parts[i].indexOf("=");
      if (eq < 0) continue;
      var name = parts[i].slice(0, eq).replace(/^\s+|\s+$/g, "");
      var value = parts[i].slice(eq + 1).replace(/^\s+|\s+$/g, "");
      if (name === "fd_guest" && value === "1") return true;
    }
    return false;
  }

  /* In-app section hashes (Dot's list, Dec 31, 2026, item 10):
   * a root link carrying one of these (/#pricing and its kin —
   * the Stripe cancel return, old shared links, bookmarks) names
   * a place INSIDE the app, not the bare landing: a flow link,
   * left alone by this gate. The ids are index.html's own section
   * ids. isLanding below in fact passes EVERY hash but the bare
   * ones — this named list exists for the other half of the fix:
   * the edge gate cannot see fragments at all (they never reach a
   * server), so a /#pricing arrival is 302'd to account.html with
   * the fragment riding along, and account.js rescues exactly
   * these named sections through the guest door. "#top" is not
   * one: it is the logo's own anchor on the bare home page. */
  var SECTION_HASHES = {};
  ["#verdict", "#pricing", "#greats", "#chart", "#compare", "#daily",
   "#trust", "#archives", "#book-of-fate", "#ask-today-card",
   "#compat", "#council", "#spreads", "#synthesis"
  ].forEach(function (h) { SECTION_HASHES[h] = true; });
  function isFlowHash(hash) {
    return SECTION_HASHES[String(hash || "")] === true;
  }

  /* The bare landing: the root path, at the top of the page, with
   * a landing query (none, or click tags only). "#top" is the
   * logo's own anchor for the top of the home page — the landing
   * itself; every other hash names a place inside the app and is
   * left alone. */
  function isLanding(loc) {
    if (!loc) return false;
    var path = String(loc.pathname || "");
    if (path !== "" && path !== "/" && !/\/index\.html$/.test(path)) return false;
    if (classifyQuery(loc.search) !== "landing") return false;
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
    BYPASS_KEY: BYPASS_KEY, isLanding: isLanding, decide: decide,
    classifyQuery: classifyQuery, isTrackingParam: isTrackingParam,
    parseQuery: parseQuery, hasGuestCookie: hasGuestCookie,
    SECTION_HASHES: SECTION_HASHES, isFlowHash: isFlowHash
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
    /* The guest door: a visitor who chose "Look around first" on
     * the entry page carries fd_guest — the app, no probe. */
    try {
      if (typeof document !== "undefined" && hasGuestCookie(document.cookie)) return;
    } catch (e) { /* unreadable cookie — the probe still decides */ }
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
