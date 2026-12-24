# Payment verification — Worker live, site wiring ready to deploy

Status (Dec 24, 2026):
- Worker deployed: https://fate-daily-verify.fatedailyapp.workers.dev/
- Both secrets set by Mosaic via secure entry: `STRIPE_SECRET_KEY`
  (restricted key, Checkout Sessions Write only) and
  `STRIPE_WEBHOOK_SECRET` (webhook active, `checkout.session.completed`).
- Site wiring done locally, NOT yet deployed (parent deploys site + the
  updated Worker code in `worker/verify.js` — the `/event` endpoint and
  204 fix are not live until the Worker is redeployed).
- No test purchase has been run yet. Do not promote checkout as gated
  until the test purchase below passes on the live site.

## How it works now
- Every checkout button (`[data-checkout-interest]` in index, funnel paid
  offer, app.js) is handled by `paid.js`: it saves the pending reading to
  localStorage first, POSTs to Worker `/checkout`, and redirects to the
  returned Stripe Checkout URL.
- If the Worker fails, the button shows an honest error ("not charged,
  try again / email us"). There is NO silent fallback to the old ungated
  Payment Link (https://buy.stripe.com/4gMaEX1Pp7O5e2U3f2awo00) — it is
  documented here only, removed from all promoted surfaces, and its
  success redirect does not carry a session id, so it would be refused
  by the gate anyway. Deactivate it in Stripe when convenient.
- Stripe success redirects to `reading.html?session_id=cs_...`.
  `reading.html` requires that session id and Worker `/verify` returning
  `{paid:true}` (Stripe: paid, 499 USD, product metadata match) before
  generating anything. Direct visits, invalid ids, and unpaid sessions
  are refused with a link to the free comparison; a verification outage
  says so honestly and asks for a reload. The personalization form only
  appears after payment is verified (e.g. different device).
- The session link is a bearer key: anyone holding it can re-verify and
  view/regenerate on a device with saved details. Copy tells buyers to
  keep it private. Replay protection beyond Stripe session lookup (KV/D1
  entitlement record in the webhook) remains a future option, not built.

## Funnel event counting — honest state
- `analytics.js` POSTs four stage names only (`comparison_complete`,
  `paid_offer_click`, `checkout_start`, `purchase_success`) to Worker
  `/event`. No personal data, cookies, or identifiers.
- `/event` counts ONLY if an Analytics Engine binding named `EVENTS`
  exists on the Worker; otherwise it returns `501 {counted:false}`.
  Nothing is counted until that binding is added — no fake counts.
- To enable counting: Cloudflare dashboard -> Workers & Pages ->
  fate-daily-verify -> Settings -> Bindings -> Add -> Analytics Engine,
  variable name `EVENTS`, dataset `fate_daily_events` (or the commented
  block in `worker/wrangler.toml` if deploying via wrangler), then
  redeploy the Worker. Query counts in Analytics Engine SQL:
  `SELECT blob1 AS stage, SUM(_sample_interval) AS n FROM fate_daily_events GROUP BY stage`.
- Cloudflare Web Analytics (Automatic, already on) counts page
  views/visits only; it has no custom-events API.

## Remaining steps
1. Parent deploys: site files (paid.js, funnel.js, app.js, index.html,
   native.js, analytics.js, privacy.html, terms.html) and updated
   `worker/verify.js` to the Worker. Optionally add the `EVENTS`
   Analytics Engine binding at the same time.
2. Test purchase (real $4.99, refundable to self): complete checkout,
   land on reading.html?session_id=..., reading generates; then open
   reading.html with no session and with a fake session — both refused;
   confirm webhook delivery succeeds in Stripe.
3. Only then promote checkout as payment-verified.
