/* Fate Daily payment verification — Cloudflare Worker (free tier).
 * DEPLOYED at https://fate-daily-verify.fatedailyapp.workers.dev with
 * STRIPE_SECRET_KEY (restricted key, Checkout Sessions Write only) and
 * STRIPE_WEBHOOK_SECRET set by Mosaic via secure entry. No secrets here.
 * NOTE: editing this file does not redeploy the Worker — parent pastes/
 * deploys it in Cloudflare (see PAYMENT-VERIFICATION.md).
 *
 * Routes:
 *   POST /checkout  -> creates a Stripe Checkout Session ($4.99 one-off),
 *                      success_url reading.html?session_id={CHECKOUT_SESSION_ID}
 *   GET  /verify?session_id=cs_... -> {paid:true} only if Stripe says the
 *                      session is paid, amount_total is 499, currency usd,
 *                      and metadata.product is full-masters-reading.
 *   POST /webhook   -> Stripe webhook, signature verified (HMAC SHA-256,
 *                      5-minute tolerance); acknowledges checkout.session.completed.
 *   POST /event     -> privacy funnel stage, name only, allowlisted
 *                      (comparison_complete, paid_offer_click,
 *                      checkout_start, purchase_success). Counted ONLY if
 *                      an Analytics Engine binding named EVENTS exists;
 *                      otherwise 501 {counted:false} — never fake counts.
 *                      No personal data, cookies, or identifiers accepted.
 *   POST /subscribe -> email signup for the daily verdict: validates the
 *                      address, stores {email, sign, focus, at} in a KV
 *                      binding named SUBSCRIBERS. If the binding is not
 *                      configured, 501 {stored:false} — never a fake
 *                      "you're on the list". (Replaces the old mailto
 *                      signup, which stored nothing at all.)
 */
const PRICE_CENTS = 499;
const PRODUCT = "full-masters-reading";
const SITE = "https://fatedaily.app";

function json(body, status) {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status: status || 200,
    headers: { "content-type": "application/json", "access-control-allow-origin": SITE,
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type" }
  });
}

async function stripe(env, path, params) {
  const res = await fetch("https://api.stripe.com/v1" + path, {
    method: params ? "POST" : "GET",
    headers: {
      authorization: "Bearer " + env.STRIPE_SECRET_KEY,
      "content-type": "application/x-www-form-urlencoded"
    },
    body: params ? new URLSearchParams(params).toString() : undefined
  });
  const data = await res.json();
  if (!res.ok) throw new Error("stripe " + res.status);
  return data;
}

function sessionIsPaid(s) {
  return !!(s && s.payment_status === "paid" && s.amount_total === PRICE_CENTS &&
    s.currency === "usd" && s.metadata && s.metadata.product === PRODUCT);
}

/* University entitlement (structure built 2026-12-28; NOT activated —
 * no school checkout endpoint exists and SCHOOL_PAUSED stays true in
 * school.js). A session entitles only if it is a completed subscription
 * checkout whose metadata names the University product AND the
 * subscription itself is active or trialing at Stripe. */
const SCHOOL_PRODUCT = "school-subscription";
function sessionIsEntitled(s) {
  return !!(s && s.mode === "subscription" && s.status === "complete" &&
    s.metadata && s.metadata.product === SCHOOL_PRODUCT &&
    s.subscription && (s.subscription.status === "active" || s.subscription.status === "trialing"));
}

async function verifyWebhookSignature(payload, header, secret) {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=")));
  if (!parts.t || !parts.v1) return false;
  if (Math.abs(Date.now() / 1000 - Number(parts.t)) > 300) return false;
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign(
    "HMAC", key, new TextEncoder().encode(parts.t + "." + payload));
  const hex = [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return hex === parts.v1;
}

const EVENT_NAMES = new Set(["comparison_complete", "paid_offer_click",
  "checkout_start", "purchase_success"]);

function validateEmail(email) {
  return typeof email === "string" && email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return json({}, 204);
    try {
      if (url.pathname === "/checkout" && request.method === "POST") {
        const s = await stripe(env, "/checkout/sessions", {
          mode: "payment",
          "line_items[0][quantity]": "1",
          "line_items[0][price_data][currency]": "usd",
          "line_items[0][price_data][unit_amount]": String(PRICE_CENTS),
          "line_items[0][price_data][product_data][name]": "Fate Daily Full Masters' Reading",
          "metadata[product]": PRODUCT,
          success_url: SITE + "/reading.html?session_id={CHECKOUT_SESSION_ID}",
          cancel_url: SITE + "/#pricing"
        });
        return json({ url: s.url });
      }
      if (url.pathname === "/verify" && request.method === "GET") {
        const id = url.searchParams.get("session_id") || "";
        if (!/^cs_[A-Za-z0-9_]+$/.test(id)) return json({ paid: false }, 400);
        try {
          const s = await stripe(env, "/checkout/sessions/" + id);
          return json({ paid: sessionIsPaid(s) });
        } catch (e) {
          if (String(e.message).includes("404")) return json({ paid: false });
          throw e;
        }
      }
      if (url.pathname === "/school-verify" && request.method === "GET") {
        const id = url.searchParams.get("session_id") || "";
        if (!/^cs_[A-Za-z0-9_]+$/.test(id)) return json({ entitled: false }, 400);
        try {
          const s = await stripe(env, "/checkout/sessions/" + id + "?expand[]=subscription");
          return json({ entitled: sessionIsEntitled(s) });
        } catch (e) {
          if (String(e.message).includes("404")) return json({ entitled: false });
          throw e;
        }
      }
      if (url.pathname === "/circle" && request.method === "GET") {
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
      if (url.pathname === "/circle" && request.method === "POST") {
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
      if (url.pathname === "/circle/report" && request.method === "POST") {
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
      if (url.pathname === "/webhook" && request.method === "POST") {
        const payload = await request.text();
        const ok = await verifyWebhookSignature(
          payload, request.headers.get("stripe-signature"), env.STRIPE_WEBHOOK_SECRET);
        if (!ok) return json({ error: "bad signature" }, 400);
        const event = JSON.parse(payload);
        /* Entitlement record hook: persist event.data.object.id in KV/D1 here
         * if replay protection beyond Stripe session lookup is wanted. */
        return json({ received: true, type: event.type });
      }
      if (url.pathname === "/event" && request.method === "POST") {
        const raw = (await request.text()).slice(0, 200);
        let name = raw.trim();
        try { name = JSON.parse(raw).name || ""; } catch (e) { /* plain-text name */ }
        if (!EVENT_NAMES.has(name)) return json({ counted: false, error: "unknown event" }, 400);
        if (!env.EVENTS || typeof env.EVENTS.writeDataPoint !== "function") {
          return json({ counted: false, error: "analytics binding not configured" }, 501);
        }
        env.EVENTS.writeDataPoint({ blobs: [name], doubles: [1], indexes: [name] });
        return json({ counted: true }, 204);
      }
      if (url.pathname === "/subscribe" && request.method === "POST") {
        let body = {};
        try { body = JSON.parse((await request.text()).slice(0, 1000)); } catch (e) { /* handled below */ }
        const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
        if (!validateEmail(email)) return json({ stored: false, error: "invalid email" }, 400);
        if (!env.SUBSCRIBERS || typeof env.SUBSCRIBERS.put !== "function") {
          return json({ stored: false, error: "subscriber store not configured" }, 501);
        }
        const clean = (v) => typeof v === "string" ? v.slice(0, 40) : "";
        await env.SUBSCRIBERS.put("sub:" + email, JSON.stringify({
          email: email, sign: clean(body.sign), focus: clean(body.focus),
          at: new Date().toISOString()
        }));
        return json({ stored: true });
      }
      return json({ error: "not found" }, 404);
    } catch (e) {
      return json({ error: "verification unavailable" }, 502);
    }
  }
};
export { sessionIsPaid, sessionIsEntitled, verifyWebhookSignature, EVENT_NAMES, validateEmail };
