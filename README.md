# Fate Daily — Tarot & Astrology MVP

A standalone, mobile-first web app: free 1-card tarot pull (full 78-card deck, upright/reversed), daily card, zodiac sign calculator, a 2027 year-ahead reading flow (name + birth date + love/money/career focus) with a free preview, and a Premium paywall screen.

**Important:** the paywall is a **placeholder**. No payment is processed and no card details are collected anywhere in this build. All readings are entertainment only (disclaimer is on the page).

## Files

| File | What it is |
|---|---|
| `index.html` | The whole page (landing, daily card, free pull, zodiac, 2027 flow, pricing) |
| `styles.css` | Dark mystical, mobile-first styling |
| `deck.js` | Full 78-card tarot deck data with upright/reversed meanings |
| `app.js` | Draw logic, zodiac calculator, daily card, 2027 preview, paywall placeholder |
| `MARKETING.md` | 10 ready-to-post TikTok/Reels slideshow scripts |

No build step, no dependencies, no backend.

## Run locally

Option A — just open it: double-click `index.html` (or open it in any browser). Everything works from the file.

Option B — local server (closer to production):

```bash
cd fate-daily
python3 -m http.server 8000
# then open http://localhost:8000
```

## Deploy (pick one — both have free tiers)

### Option 1: Vercel (free Hobby tier)

1. Create a free account at vercel.com (sign up with GitHub or email) — **Mosaic must create this himself**.
2. Easiest no-code route: go to vercel.com → **Add New → Project → Deploy** and drag-and-drop the `fate-daily` folder, or import it from a GitHub repo.
3. Framework preset: **Other**. Build command: none. Output directory: the folder itself (`.`).
4. Deploy. You get a free `*.vercel.app` URL with HTTPS.
5. Cost: **$0** on Hobby for a static site like this. A custom domain is optional (~$10–15/year from a registrar) and can be attached in Project → Settings → Domains.

### Option 2: Render (free static site)

1. Create a free account at render.com — **Mosaic must create this himself**.
2. Push this folder to a GitHub repo (or use Render's manual deploy).
3. Render dashboard → **New → Static Site** → connect the repo.
4. Build command: leave blank (or `echo ok`). Publish directory: `.` (or `fate-daily` if it's a subfolder of the repo).
5. Deploy. You get a free `*.onrender.com` URL with HTTPS.
6. Cost: **$0** for a static site. (Note: free *web services* on Render sleep; free *static sites* do not — this app is static, so use Static Site.)

Either way, going live is a ~10-minute job once the account exists. Do not pay for hosting until the app is earning.

## Add real payments later (Stripe Payment Links — no code backend needed)

1. Create a Stripe account at stripe.com — **Mosaic must create this himself** (it needs his legal name, tax info, and bank account for payouts; nobody else can or should do this for him).
2. In Stripe Dashboard → **Product catalog**, create one product "Fate Daily Premium" with two prices:
   - **$49.99/year** recurring (the plan pushed first in the app)
   - **$9.99/month** recurring
3. For each price, create a **Payment Link** (Payments → Payment Links → New). Stripe hosts the checkout page and collects cards securely — card details never touch this site.
4. In `index.html`, replace each pricing `<button data-plan="...">` with a link to the matching Payment Link, e.g.:
   ```html
   <a class="btn btn-gold" href="https://buy.stripe.com/YOUR_LINK">Start Annual</a>
   ```
   Then delete the placeholder click handler at the bottom of `app.js`.
5. Stripe fees (standard US): **2.9% + 30¢ per successful charge**. On $49.99 that's about $1.75; on $9.99 about $0.59.
6. **Unlocking content:** Payment Links alone don't gate content. MVP approach: set the Payment Link's after-payment redirect to a "thank you / your reading" page with an unguessable URL. Proper accounts + entitlement checks (e.g. Supabase/Firebase auth + Stripe webhooks) are the v2 step once people are actually paying. Be honest in marketing about what subscribers get until gating is real.
7. Before charging anyone: add Terms of Service, Privacy Policy, a refund/cancellation policy, business contact email, and keep the entertainment-only disclaimer prominent. Check Stripe's restricted-business rules and your local tax obligations for digital subscriptions.

## Accounts Mosaic must create himself

Nobody can create these for him — they need his identity, and passwords should only ever go into the services' own secure sign-up pages, never shared in chat:

1. **Hosting:** Vercel *or* Render (free) — plus GitHub if using the repo route.
2. **Payments:** Stripe (needs ID/tax/bank details) — only when ready to charge.
3. **Posting:** TikTok and Instagram accounts for the slideshow marketing in `MARKETING.md`.
4. **Optional:** a domain registrar account if he wants a custom domain (~$10–15/year). Not required to launch.

## Honest expectations

- This MVP proves the product surface; revenue in this category comes from distribution (daily short-form posts) + a working paywall, not from the page existing.
- Comparable consumer AI tarot/astrology apps have reported five-figure monthly revenue, but that is the top of the market, not a typical outcome. Most apps earn little. Treat this as a cheap experiment: $0 hosting, time is the main cost.
- Never promise guaranteed predictions, and never give medical/financial advice in readings or marketing. The disclaimer on the page must stay.
