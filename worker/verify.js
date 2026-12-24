/* Fate Daily payment verification — Cloudflare Worker (free tier).
 * Prepared, NOT deployed. No secrets in this repo: STRIPE_SECRET_KEY and
 * STRIPE_WEBHOOK_SECRET are Worker secrets set via secure entry (see
 * PAYMENT-VERIFICATION.md). Until deployed, reading.html cannot verify
 * payment server-side — that limit is stated honestly on the site.
 *
 * Routes:
 *   POST /checkout  -> creates a Stripe Checkout Session ($4.99 one-off),
 *                      success_url reading.html?session_id={CHECKOUT_SESSION_ID}
 *   GET  /verify?session_id=cs_... -> {paid:true} only if Stripe says the
 *                      session is paid, amount_total is 499, currency usd,
 *                      and metadata.product is full-masters-reading.
 *   POST /webhook   -> Stripe webhook, signature verified (HMAC SHA-256,
 *                      5-minute tolerance); acknowledges checkout.session.completed.
 */
const PRICE_CENTS = 499;
const PRODUCT = "full-masters-reading";
const SITE = "https://fatedaily.app";

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { "content-type": "application/json", "access-control-allow-origin": SITE }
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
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
        const s = await stripe(env, "/checkout/sessions/" + id);
        return json({ paid: sessionIsPaid(s) });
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
      return json({ error: "not found" }, 404);
    } catch (e) {
      return json({ error: "verification unavailable" }, 502);
    }
  }
};
export { sessionIsPaid, verifyWebhookSignature };
