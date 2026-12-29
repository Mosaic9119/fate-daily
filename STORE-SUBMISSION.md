# Fate Daily — App Store + Google Play submission pack (Dec 21, 2026)

## Honest headline
No one can guarantee zero rejections. Fortune telling is a category Apple
names as saturated (Guideline 4.3b, tightened June 2026): new submissions
are not accepted "unless they offer a meaningfully different or improved
experience." Our whole submission must prove that difference in the first
screen, screenshots, description, and review notes. Rejection is not final:
fix, reply, resubmit free. Fees below are not refunded either way.

## Fees (non-refundable)
| Item | Cost | Refund if rejected? |
|---|---|---|
| Apple Developer Program | $99/year, every year; app leaves store if it lapses | No |
| Google Play Console | $25 once | No (also not refunded if ID check fails) |
| Resubmission / updates / review | $0 | — |
| Commission on subscriptions | Apple 15% if enrolled in Small Business Program (must enroll, not automatic), else 30% yr 1 / 15% after. Google US ~15% total (10% service + 5% billing) | — |
Year 1 total to be on both stores: **$124**. Year 2+: $99/year.

## What gets tarot/astrology apps flagged — and our status

### 1. Apple 4.3(b) Spam / saturated fortune-telling — HIGHEST RISK
Flag: indistinguishable horoscope/tarot app.
Our difference (lead with this everywhere, never bury it):
- Six ancient astrology masters (Ptolemy, Valens, Dorotheus, Manilius,
  Abu Ma'shar, Lilly) interpret the *same* computed chart on the *same*
  specific day, side by side, with agreement/split shown.
- Eight tarot masters interpret the *same* card (Etteilla to Pollack).
- Real computed birth chart (JPL Keplerian elements, Rising from sidereal
  time, transits, accuracy limits printed) — not canned horoscopes.
- No account, chart never leaves device, 30-day no-repeat ledger,
  warm/honest tone toggle, "show the working" on every reading.
Review notes must say this in the first 3 lines (draft below).

### 2. Apple 4.2 / Google limited functionality — thin website wrapper
Flag: repackaged website in a WebView.
Fixes required before submit (not yet done):
- Bundle everything offline: local fonts (Google Fonts link must go),
  all JS/art in the binary. App must fully work in airplane mode.
- Native features wired, not just installed: daily local notification
  (opt-in, warm copy), haptics on card flip, native share sheet,
  splash screen + app icon, safe-area layout.
- No "visit our website" surfaces, no external links except legal/support.

### 3. Apple 3.1.1 / Google Payments — Stripe in app = rejection
Digital subscriptions inside the native app MUST use Apple IAP / Play
Billing. Stripe Payment Links in the app are a guaranteed flag (US
link-out exception exists on Apple but we are not using it — safest).
Status: Stripe steering copy removed; `native.js` hides external-pay
elements and shows Restore Purchases in native builds only.
Decision needed (pick one):
- **A. Free v1 (recommended to pass first):** remove/hide Premium pricing
  in native build, ship free, add IAP in v1.1 once approved + users exist.
- **B. Paid v1:** integrate StoreKit 2 + Play Billing (e.g. RevenueCat),
  create products `fatedaily_annual_4999` / `fatedaily_monthly_999`,
  sandbox-test purchase/restore/cancel, expired-subscription test account
  for reviewer. Placeholder paywall buttons = 2.1 completeness rejection.
  Do NOT submit B with placeholder buttons.

### 4. Apple 3.1.2 subscriptions / Google subscriptions policy
Paywall must show before purchase: price, period, auto-renew, cancel path,
Terms + Privacy links, Restore Purchases. Done in copy (index.html pricing
+ terms.html). No free-trial claims unless a real trial is configured.
No hard paywall before any free value (free core stays free).

### 5. Privacy: Apple 5.1.1 + labels/manifest; Google Data Safety
- Privacy policy URL required in store listing AND in app: `privacy.html`
  (created). Must be live on public HTTPS before submitting:
  https://fatedaily.app/privacy.html (after deploy).
- Apple App Privacy labels + Google Data Safety must match the build
  exactly: currently "Data Not Collected" is truthful ONLY if fonts are
  bundled and no analytics/crash/ads SDKs are added. Any SDK added =
  update labels + policy first. Mismatch is Google's #1 rejection cause.
- Apple PrivacyInfo.xcprivacy manifest required in iOS build (Capacitor
  template + required-reason APIs, e.g. UserDefaults).
- No tracking => no ATT prompt. Do not add ad/analytics SDKs in v1.

### 6. Account deletion (Apple 5.1.1(v), Google dual requirement)
Only required if accounts exist. Fate Daily has NO accounts — say so in
review notes and Data Safety ("does not allow account creation").
`delete-data.html` created anyway (erases on-device data; doubles as the
Google web deletion link if accounts are ever added). If accounts are
added later: in-app deletion + web link both become mandatory, and
Sign in with Apple is required if any third-party login is offered (4.8).

### 7. Apple 2.1 completeness / 2.3 metadata; Google misrepresentation
- No placeholder text, dead buttons, "coming soon", or broken links.
  Current flags: "Checkout is not live yet" copy and non-functional
  Start buttons must NOT ship in native build (see decision A/B above).
- Screenshots must show the real app UI (no mockups of unbuilt features,
  no competitor names/logos — never mention Co-Star in listing/metadata;
  Apple 4.1/5.2 copycat + trademark).
- Description: no guaranteed predictions, no medical/financial claims,
  no "#1 / best" unverifiable superlatives, entertainment framing present.
- Age rating: answer questionnaire honestly (fortune telling / mature
  themes as applicable); subscriptions 18+ stated in terms/disclaimer.
- Support URL + contact email required: fatedailyapp@gmail.com.
- Demo account: not needed (no login) — state that in review notes.

### 8. Apple 5.2 / IP
- Card art is AI-generated/original; deck meanings are original text.
  Historical masters are modern interpretations, not quotations (stated
  in terms + UI). No Rider-Waite-Smith artwork reproduced — keep it that
  way; do not add scanned deck art.
- Fonts: Pirata One / Cinzel / Jost / IM Fell are open-license (OFL);
  bundle license files in repo when bundling fonts.

### 9. Google-specific gates
- New personal Play account: closed test, **12 testers opted in for 14
  consecutive days**, before production access. Start this clock early;
  it is the longest pole. (Organization account avoids it but needs
  D-U-N-S + legal entity.)
- Target Android 16 / API 36 for new apps from Aug 31, 2026.
- Identity verification (government ID + matching payment card).
- Content rating questionnaire, target audience (not children),
  ads declaration (no ads), financial-features declaration (none).

### 10. Apple-specific gates
- Build with current Xcode/SDK; iOS build needs a Mac or cloud CI
  (e.g. Codemagic/GitHub Actions macOS runner). No Mac owned yet — budget
  cloud build time or borrow.
- Enroll in Small Business Program before first sale (15% vs 30%).
- Paid Apps agreement + tax/banking in App Store Connect before IAP sells.

## Build pack in this repo
- `capacitor.config.json` — appId `com.fatedaily.app`, webDir `www`.
  Confirm bundle ID availability before enrolling; changing later = new app.
- `package.json` — Capacitor 6 + app/haptics/share/local-notifications/
  splash-screen plugins. `npm i`, `npx cap add ios`, `npx cap add android`.
- `scripts/build-www.js` — copies site to `www/` (tests/posts/docs excluded).
- `native.js` — native flag: strips external payment, store-billing copy,
  Restore Purchases wiring (expects `FatePurchases` plugin from IAP SDK).
- `manifest.webmanifest` + `icons/` — 1024 (Apple, no alpha), 512, 192, 180
  generated from profile art. Check icon at small size; text in icon may
  read poorly — consider emblem-only variant before submit.
- `privacy.html`, `terms.html`, `delete-data.html` — linked in footer +
  paywall. Deploy to GitHub Pages so URLs are live for store forms.

## Screenshots to capture (real app, majestic art, no disclaimer banners)
Apple 6.9" (1320x2868) required set, 6.5" optional; Google phone
1080x1920+ min 2, feature graphic 1024x500.
1. Hero / pick-a-pile mid-flip — "Pick a pile. Your fate, daily."
2. Six masters side by side — "Six ancient masters. One chart."
3. Tarot masters — "Eight tarot masters. One card."
4. Birth chart wheel — "Your real birth chart, computed."
5. You + Them day-by-day — "Every specific day. Every specific person."
6. Daily card + why-box — "Never repeated. Never cruel. Never hidden."
Captions must describe only features in the build.

## Listing metadata draft
- Name: Fate Daily — Tarot & Astrology (check availability; 30 chars Apple)
- Subtitle: Six ancient masters, one chart
- Keywords (Apple, no competitor names): tarot,astrology,birth chart,
  horoscope,daily card,compatibility,zodiac,profection,transits
- Description lead: "Six ancient masters. One chart. Your fate. Fate Daily
  computes your real birth chart, then shows how Ptolemy, Valens,
  Dorotheus, Manilius, Abu Ma'shar and Lilly would each read your day —
  and how eight tarot masters would read your card. Free daily card,
  pick-a-pile, birth chart and compatibility. No account. Your chart
  never leaves your phone. Readings are for entertainment."
- Category: Entertainment (primary), Lifestyle (secondary).

## Review notes draft (paste into App Store Connect / Play)
"Fate Daily is not a generic horoscope app. It computes a real natal
chart on-device (planetary positions from orbital elements, Rising sign
from sidereal time) and presents six historically distinct astrological
interpretations of the same chart/day side by side, plus eight tarot
traditions on the same card — a meaningfully different experience under
4.3(b). No account or login exists; all features are reachable without
sign-in. Birth data never leaves the device. Readings are entertainment
only (disclaimer in app). [Free v1: no purchases in this build. /
Paid v1: subscriptions via IAP; test account with expired subscription
provided.]"

## Submission checklist
Owner-only steps:
- [ ] Decide free v1 (A) vs paid v1 (B)
- [ ] Apple Developer enrollment $99/yr (legal name James Cole, ID check)
- [ ] Google Play Console $25 + identity verification
- [ ] Enroll Apple Small Business Program; Paid Apps/tax/banking if B
- [ ] Recruit 12 Android testers; start 14-day closed test clock
- [ ] Confirm bundle ID + app name availability
Build steps:
- [ ] Deploy privacy/terms/delete pages; verify URLs return 200 logged-out
- [ ] Bundle fonts + OFL licenses; remove Google Fonts links
- [ ] Wire notifications/haptics/share; airplane-mode test full app
- [ ] Remove placeholder checkout copy/buttons from native build (A)
      or integrate + sandbox-test IAP/restore/cancel (B)
- [ ] PrivacyInfo.xcprivacy; App Privacy labels; Data Safety form
- [ ] Icon final (emblem-only check), screenshots, feature graphic
- [ ] Age/content ratings, support URL, review notes, metadata
- [ ] TestFlight + Play closed test; fix crashes (2.1) before review
