/* Fate Daily services — Cloudflare Worker (free tier).
 * DEPLOYED at https://fate-daily-services.fatedailyapp.workers.dev
 * Split from fate-daily-verify on 2026-12-28: the payment Worker's Stripe
 * secrets live in its deployed version and must never be disturbed by a
 * redeploy, so the endpoints that need no secrets live here instead.
 *
 * Routes (all of them also answer under the /api prefix — the
 * first-party route on fatedaily.app; see the fetch handler):
 *   POST /subscribe     -> age-gated (a declared 13–17 / 18+ group
 *                          comes first; under-13 refused, nothing
 *                          stored), validates the address, stores
 *                          {email, sign, focus, age_band, at} in KV
 *                          binding SUBSCRIBERS; without the binding,
 *                          501 {stored:false} — never a fake
 *                          "you're on the list".
 *   GET  /circle        -> the Inner Circle commons board (KV CIRCLE).
 *   POST /circle        -> post a message (pseudonymous, max 500 chars).
 *   POST /circle/report -> report a message; 3 reports hide it pending
 *                          review (moderation rule, 2026-12-28).
 *   /forum/*            -> the Inner Circle Commons forum (FORUM-BUILD.md),
 *                          handled by forum/forum.js against the D1 binding
 *                          FORUM_DB. Without the binding every /forum route
 *                          answers an honest 501. The legacy /circle board
 *                          above keeps working until the forum flip.
 *   /account/*          -> member accounts: saved paid readings
 *                          (ACCOUNTS-BUILD.md), handled by the same
 *                          forum/forum.js module — one identity system
 *                          (members / emailed codes / sessions) for the
 *                          forum and for accounts. Saving a reading
 *                          re-verifies its Stripe session with the
 *                          verify Worker before anything is stored;
 *                          this Worker holds no Stripe secret and the
 *                          verify Worker is never touched.
 *   GET fatedaily.app/  -> the edge landing gate (see handleRootGate
 *                          below): when a zone route sends the bare
 *                          root here, a definitive signed-out visitor
 *                          is redirected to /account.html and everyone
 *                          else — members, and every doubtful case —
 *                          is passed through to the Pages origin, so
 *                          the front door behaves exactly as it does
 *                          without the gate. The gate decision ignores
 *                          click tags (fbclid, utm_… — a tagged root
 *                          link gates like a clean one) and NEVER
 *                          gates a payment return (the checkout's
 *                          session_id parameter). A visitor who
 *                          chose the entry page's guest door (the
 *                          fd_guest cookie, set by the "Look around
 *                          first" link) passes through as a guest.
 *                          The client-side gate.js remains as the
 *                          second layer and classifies the query
 *                          the same way.
 * One optional secret, no Stripe secrets: when the RESEND_API_KEY
 * secret is bound on this Worker, the fetch handler below builds
 * env.FORUM_MAIL from it (see bindForumMail) so the forum/account
 * sign-in codes can be delivered through Resend. Without the secret
 * the mail binding stays unbound and code requests answer 501.
 * No personal data beyond what a route states.
 */
import { handleForum, handleAccount } from "./forum/forum.js";
const SITE = "https://fatedaily.app";
const MAIL_FROM = "Fate Daily <signin@fatedaily.app>";

/* Sign-in code delivery for /forum and /account: forum.js sends
 * through env.FORUM_MAIL ({async send({to, subject, text})}). When
 * the RESEND_API_KEY secret is present, construct that binding here
 * from Resend's HTTPS API; when it is absent, FORUM_MAIL stays
 * unbound and the code routes keep their honest 501. The key rides
 * only in the Authorization header — never logged, never echoed in
 * a response. A non-2xx from Resend throws, so forum.js surfaces an
 * honest failure (502) instead of claiming a code was sent. */
function bindForumMail(env) {
  if (!env || typeof env.RESEND_API_KEY !== "string" || !env.RESEND_API_KEY) return;
  const key = env.RESEND_API_KEY;
  env.FORUM_MAIL = {
    async send({ to, subject, text }) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "authorization": "Bearer " + key,
          "content-type": "application/json"
        },
        body: JSON.stringify({ from: MAIL_FROM, to: to, subject: subject, text: text })
      });
      if (!res.ok) throw new Error("mail delivery failed (" + res.status + ")");
    }
  };
}

function json(body, status) {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status: status || 200,
    headers: { "content-type": "application/json", "access-control-allow-origin": SITE,
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type" }
  });
}

function validateEmail(email) {
  return typeof email === "string" && email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/* ---------------- the edge landing gate ----------------
 * Mosaic's ruling (Dec 31, 2026, 20:16 CST): opening the link puts
 * a signed-out visitor ON the create-account / log-in page, like
 * Facebook and Instagram. gate.js made that decision in the page,
 * but inside Instagram's webview its status probe could race past
 * its timeout and the doubt fallback ("show the app") fired — the
 * gate never bounced anyone. The decision now ALSO lives here, at
 * the edge, where there is no race: when the zone route for the
 * apex (fatedaily.app/*, added in the dashboard, separately) sends
 * fatedaily.app/ to this Worker, the fd_forum session cookie is
 * checked against D1 before anything is served. (The route is a
 * wildcard because the bare-root pattern matches only a queryless
 * URL — a tagged root link never reached the gate until it was
 * widened; the fetch handler passes every non-API apex path
 * through to the origin, so the wider route changes nothing for
 * the site's pages.)
 *
 * The safety rule outranks the gate: the home page must never
 * break. Only a DEFINITIVE signed-out answer redirects; a valid
 * session, a missing or broken account store, a service error, or
 * any ambiguity passes the request through to the origin, which is
 * exactly what a visit does today. Only the bare root is gated —
 * /index.html, hashes (which never reach a server) and every other
 * path are untouched, and requests to any other host (workers.dev)
 * never enter here at all.
 *
 * The query is classified the way gate.js classifies it (the two
 * layers must agree): a payment return is NEVER gated — the
 * checkout's success redirect carries session_id={CHECKOUT_SESSION_ID}
 * (to reading.html today; the parameter is the return's signature
 * wherever it lands, and a returning buyer must never be bounced
 * to sign-up). Click tags — fbclid, igsh, igshid, utm_* and the
 * other platforms' equivalents — are ignored: they say where a
 * tap came from, nothing about where it is going, so a tagged
 * root link is the same cold landing as a clean one (Perplexity's
 * catch, Dec 31, 2026: Instagram staples fbclid onto tapped links
 * and the gate ignored tagged links by design, so the bounce
 * never fired in the Instagram webview). Any other parameter —
 * the funnel's ?sign= / ?focus= / ?from=, a malformed session_id,
 * anything unknown — marks a flow link into the app, and the gate
 * leaves it alone. */
const APEX_HOST = "fatedaily.app";
const ACCOUNT_PAGE = SITE + "/account.html";

/* The Stripe checkout-session shape paid.js itself accepts
 * (sessionIdFromSearch in paid.js: cs_ plus word characters). */
const STRIPE_SESSION_RE = /^cs_[A-Za-z0-9_]+$/;
const TRACKING_PARAMS = new Set([
  "fbclid", "igsh", "igshid", "gclid", "dclid", "msclkid",
  "ttclid", "twclid", "mc_cid", "mc_eid", "li_fat_id"
]);

function isTrackingParam(name) {
  return TRACKING_PARAMS.has(name) || name.startsWith("utm_");
}

/* May the gate decide this root request? Only a cold landing:
 * no query at all, or a query of nothing but click tags — and
 * never a payment return, which outranks even a tagged link. */
function rootGateable(searchParams) {
  const sid = searchParams.get("session_id");
  if (sid && STRIPE_SESSION_RE.test(sid)) return false;
  for (const name of searchParams.keys()) {
    if (!isTrackingParam(name)) return false;
  }
  return true;
}

/* The guest door (Mosaic's ruling, Dec 31, 2026, 20:49 CST): the
 * entry page carries a small "Look around first" link, and its
 * "Back to Fate Daily" footer link is a working guest path — both
 * set a plain fd_guest=1 cookie before leading into the app. It
 * is a session cookie, so the choice lasts the browser session
 * and a fresh session lands on the account page first again,
 * exactly as the gate rules. A root request carrying it belongs
 * to a visitor who already made that choice on the entry page:
 * serve the app, no verdict needed. The cookie is not a
 * credential — it opens nothing but the public front door. */
function hasGuestCookie(request) {
  const raw = request.headers.get("cookie") || "";
  for (const part of raw.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() === "fd_guest" &&
        part.slice(eq + 1).trim() === "1") return true;
  }
  return false;
}

function isApexRoot(request, url) {
  return url.hostname === APEX_HOST && url.pathname === "/";
}

/* The gate's session verdict, read from the account system's own
 * side-effect-free status check — the same signed_in answer the
 * pages' probes read, produced by the same memberBySession lookup
 * against the same D1 sessions table. Returns true for a member,
 * false only for a definitive signed-out answer, and null for
 * every doubtful shape (store unbound -> 501, service error ->
 * 502, malformed payload, a throw) so doubt can never build a
 * wall. The probe is a plain internal call: it creates nothing,
 * sends nothing, and touches no rate ledger. */
async function sessionVerdict(request, env) {
  try {
    const probe = new Request(SITE + "/account/auth/status", {
      method: "GET",
      headers: request.headers
    });
    const res = await handleAccount(probe, env);
    if (!res || res.status !== 200) return null;
    const data = await res.json().catch(() => null);
    if (!data || typeof data.signed_in !== "boolean") return null;
    return data.signed_in;
  } catch (e) {
    return null;
  }
}

/* Serve the app home exactly as a direct visit does: pass the
 * request through to the origin. A fetch() from a Worker to a URL
 * in its own zone is NOT routed back through the zone's Worker
 * routes — routes cannot be the target of a same-zone fetch — so
 * this lands on the GitHub Pages origin behind the apex DNS
 * records and cannot loop into this gate. Content stays the Pages
 * build, byte for byte. */
async function serveHome(request) {
  return fetch(request);
}

async function handleRootGate(request, env, url) {
  const gateable = (request.method === "GET" || request.method === "HEAD") &&
    rootGateable(url.searchParams) && !hasGuestCookie(request);
  if (gateable) {
    const verdict = await sessionVerdict(request, env);
    if (verdict === false) {
      /* Definitive signed-out: the account page, create box first
       * (account.html's own composition). no-store, so a browser
       * can never pin the bounce and strand a member who has since
       * signed in behind a cached redirect. */
      return new Response(null, {
        status: 302,
        headers: {
          "location": ACCOUNT_PAGE,
          "cache-control": "private, no-store",
          "vary": "cookie"
        }
      });
    }
    /* A member, or any doubt at all: the app, untouched. */
  }
  try {
    return await serveHome(request);
  } catch (e) {
    /* The pass-through itself failed, which means the origin is
     * unreachable — the front door is down with or without this
     * gate. Answer plainly rather than hang. */
    return new Response("fatedaily.app is having a moment — please try again shortly.", {
      status: 502,
      headers: { "content-type": "text/plain; charset=utf-8" }
    });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    bindForumMail(env);
    /* The edge landing gate: only the bare root of the apex host
     * is decided here. The apex reaches this Worker through the
     * fatedaily.app/* zone route; every other apex path flows on
     * below and is passed through to the Pages origin at the end
     * of the handler, untouched. */
    if (isApexRoot(request, url)) {
      return handleRootGate(request, env, url);
    }
    /* First-party door: the same routes also answer under /api/* on
     * fatedaily.app itself (a zone Worker route), so the site's
     * pages call their own origin and the session cookie is a
     * first-party cookie — the cross-site workers.dev cookie is
     * blocked by WebKit on iPhones (Astra's critical gate,
     * Dec 31, 2026). The prefix is stripped here and the handlers
     * see the plain paths either way. */
    let path = url.pathname;
    if (path === "/api" || path.startsWith("/api/")) {
      const stripped = new URL(url.toString());
      stripped.pathname = path.slice(4) || "/";
      request = new Request(stripped.toString(), request);
      path = stripped.pathname;
    }
    if (path === "/forum" || path.startsWith("/forum/")) {
      return handleForum(request, env);
    }
    if (path === "/account" || path.startsWith("/account/")) {
      return handleAccount(request, env);
    }
    if (request.method === "OPTIONS") return json({}, 204);
    try {
      if (path === "/circle" && request.method === "GET") {
        if (!env.CIRCLE || typeof env.CIRCLE.get !== "function") {
          return json({ configured: false, error: "circle store not configured" }, 501);
        }
        let ids = [];
        try { ids = JSON.parse((await env.CIRCLE.get("circle:index")) || "[]"); } catch (e) { ids = []; }
        const messages = [];
        for (const id of ids.slice(-50)) {
          try {
            const m = JSON.parse((await env.CIRCLE.get("circle:msg:" + id)) || "null");
            if (m && !m.hidden) messages.push({ id: m.id, name: m.name, text: m.text, at: m.at });
          } catch (e) { /* skip unreadable entries */ }
        }
        return json({ configured: true, messages: messages });
      }
      if (path === "/circle" && request.method === "POST") {
        if (!env.CIRCLE || typeof env.CIRCLE.put !== "function") {
          return json({ posted: false, error: "circle store not configured" }, 501);
        }
        let body = {};
        try { body = JSON.parse((await request.text()).slice(0, 2000)); } catch (e) { /* handled below */ }
        const text = typeof body.text === "string" ? body.text.trim().slice(0, 500) : "";
        if (text.length < 2) return json({ posted: false, error: "message too short" }, 400);
        const name = (typeof body.name === "string" && body.name.trim())
          ? body.name.trim().slice(0, 40) : "Anonymous reader";
        const id = "m" + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
        const msg = { id: id, name: name, text: text, at: new Date().toISOString(), reports: 0, hidden: false };
        await env.CIRCLE.put("circle:msg:" + id, JSON.stringify(msg));
        let ids = [];
        try { ids = JSON.parse((await env.CIRCLE.get("circle:index")) || "[]"); } catch (e) { ids = []; }
        ids.push(id);
        await env.CIRCLE.put("circle:index", JSON.stringify(ids.slice(-200)));
        return json({ posted: true, id: id });
      }
      if (path === "/circle/report" && request.method === "POST") {
        if (!env.CIRCLE || typeof env.CIRCLE.get !== "function") {
          return json({ reported: false, error: "circle store not configured" }, 501);
        }
        let body = {};
        try { body = JSON.parse((await request.text()).slice(0, 200)); } catch (e) { /* handled below */ }
        const id = typeof body.id === "string" ? body.id : "";
        const raw = id ? await env.CIRCLE.get("circle:msg:" + id) : null;
        if (!raw) return json({ reported: false, error: "no such message" }, 404);
        const msg = JSON.parse(raw);
        msg.reports = (msg.reports || 0) + 1;
        if (msg.reports >= 3) msg.hidden = true; /* moderation: 3 reports hide pending review */
        await env.CIRCLE.put("circle:msg:" + id, JSON.stringify(msg));
        return json({ reported: true, hidden: !!msg.hidden });
      }
      if (path === "/subscribe" && request.method === "POST") {
        let body = {};
        try { body = JSON.parse((await request.text()).slice(0, 1000)); } catch (e) { /* handled below */ }
        /* The join list is gated like everything else (Astra's
         * residual gate, Dec 31, 2026): an age group is declared
         * BEFORE the address is collected. An under-13 answer is
         * refused and nothing is stored; no declared group, no
         * signup. The band is checked before the address is even
         * validated, so a refused answer never reaches the store. */
        const band = typeof body.age_band === "string" ? body.age_band.trim().toLowerCase() : "";
        if (band === "under13") {
          return json({ stored: false, error: "the email list is for readers 13 and older" }, 403);
        }
        if (band !== "minor" && band !== "adult") {
          return json({ stored: false, error: "choose your age group (13–17 or 18+) to join the list" }, 400);
        }
        const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
        if (!validateEmail(email)) return json({ stored: false, error: "invalid email" }, 400);
        if (!env.SUBSCRIBERS || typeof env.SUBSCRIBERS.put !== "function") {
          return json({ stored: false, error: "subscriber store not configured" }, 501);
        }
        const clean = (v) => typeof v === "string" ? v.slice(0, 40) : "";
        await env.SUBSCRIBERS.put("sub:" + email, JSON.stringify({
          email: email, sign: clean(body.sign), focus: clean(body.focus),
          age_band: band,
          at: new Date().toISOString()
        }));
        return json({ stored: true });
      }
      /* The apex host is a website first. The zone route for the
       * root was widened to fatedaily.app/* because the bare-root
       * pattern matches only a queryless URL — a tagged root link
       * (Perplexity's catch) never reached the gate at all. With
       * the widened route, EVERY apex path arrives here, so any
       * apex path that is not this Worker's own surface (and not
       * the /api door, whose unknown paths keep the API's honest
       * 404) belongs to the Pages origin and is passed through to
       * it, exactly as a direct visit is served. The API's own
       * hosts (workers.dev) keep the plain 404 below. */
      const onApiDoor = url.pathname === "/api" || url.pathname.startsWith("/api/");
      if (url.hostname === APEX_HOST && !onApiDoor) {
        try {
          return await serveHome(request);
        } catch (e) {
          return new Response("fatedaily.app is having a moment — please try again shortly.", {
            status: 502,
            headers: { "content-type": "text/plain; charset=utf-8" }
          });
        }
      }
      return json({ error: "not found" }, 404);
    } catch (e) {
      return json({ error: "service unavailable" }, 502);
    }
  }
};
export { validateEmail };
