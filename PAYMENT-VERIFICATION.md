# Payment verification — prepared, not deployed

Current honest limit: the static site cannot verify payment on
`reading.html`; anyone opening it can use the fallback form. The $4.99
Stripe Payment Link flow is unchanged and unbroken until the steps below
are done. Do not promote paid checkout as gated until then.

## What is prepared
`worker/verify.js` (Cloudflare Worker, free tier) + `worker/wrangler.toml`:
- `POST /checkout` creates a Stripe Checkout Session ($4.99, metadata
  `product=full-masters-reading`), success redirect to
  `reading.html?session_id={CHECKOUT_SESSION_ID}`.
- `GET /verify?session_id=cs_...` returns `{paid:true}` only when Stripe
  reports `payment_status=paid`, `amount_total=499`, `currency=usd`, and
  the product metadata matches.
- `POST /webhook` verifies the Stripe signature (HMAC SHA-256, 5-minute
  tolerance) before acknowledging `checkout.session.completed`.
No secrets are in the repo.

## Exact remaining steps (Mosaic, secure entry only)
1. Cloudflare dashboard (existing fatedaily.app account): Workers & Pages
   -> create Worker `fate-daily-verify`, paste `worker/verify.js`, deploy.
   Note its URL (e.g. `https://fate-daily-verify.<account>.workers.dev`).
2. Stripe dashboard -> Developers -> API keys: copy the secret key
   (`sk_live_...`) into the Worker secret `STRIPE_SECRET_KEY` via
   Cloudflare's secret entry — never chat, never the repo.
3. Stripe dashboard -> Developers -> Webhooks -> Add endpoint:
   `<worker-url>/webhook`, event `checkout.session.completed`. Copy the
   signing secret (`whsec_...`) into Worker secret
   `STRIPE_WEBHOOK_SECRET` the same secure way.
4. Tell Muse the Worker URL only (not a secret). Muse then wires:
   checkout buttons to `POST <worker-url>/checkout`, and `reading.html`
   to require `GET <worker-url>/verify?session_id=...` returning
   `{paid:true}` before generating, with an honest message otherwise.
5. Test with a real $4.99 purchase and a direct `reading.html` visit
   (must be refused without a paid session) before promoting checkout.

## Analytics remaining step
Cloudflare dashboard -> Analytics & Logs -> Web Analytics -> Add
fatedaily.app (Automatic if proxied, else paste the site token into
`analytics.js` TOKEN). Funnel events already allow-listed and tracked by
name only: `comparison_complete`, `paid_offer_click`, `checkout_start`
(plus existing stages). Nothing sends until enabled; no cookies,
fingerprinting, birth data, email, sign, or free text.
