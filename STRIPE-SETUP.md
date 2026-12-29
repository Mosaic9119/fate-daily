# Stripe setup — instant personalized reading (Dec 23, 2026)

Paid delivery is now instant on-site, not email-only:

1. Before checkout, `paid.js` saves sign/question/person/card/birth details
   to localStorage on the buyer's device (`fate-daily:pending-reading:v1`).
2. Buyer pays via the existing $4.99 Payment Link:
   https://buy.stripe.com/4gMaEX1Pp7O5e2U3f2awo00
3. Stripe must redirect after payment to the success page, which generates
   the personalized Full Masters' Reading instantly (six astrology masters +
   modern doctrine comparison + eight tarot masters). Stripe emails the receipt.
4. If saved details are missing on the return device, `reading.html` shows a
   fallback form (sign/focus/question/person/birth date+time) and generates then.

## REQUIRED dashboard step (needs Stripe login — not done in code)

Stripe Dashboard → Payment Links → Full Masters' Reading ($4.99) → Edit →
After payment → **Redirect customers to your website** →
`https://fatedaily.app/reading.html`

Until that redirect is set, buyers land on Stripe's confirmation page instead
of their reading (receipt still emails; reading still works if they open
https://fatedaily.app/reading.html on the same device/browser).

## Honest limitation

Static site, no server: payment cannot be cryptographically verified on
`reading.html`. Anyone opening that URL can generate a reading via the
fallback form (the underlying masters are already free depth on the homepage;
the paid value is the personalized, assembled, instant delivery). Real gating
needs a server/Stripe webhook or store billing in the native app.
