const assert = require("assert");
const F = require("./funnel.js");

// Every sign x focus yields two genuinely different verdicts, deterministically.
for (const sign of F.SIGNS) {
  for (const focus of F.FOCUSES) {
    const a = F.verdictFor({ sign: sign.id, focus: focus.id, date: "2026-12-22" });
    const b = F.verdictFor({ sign: sign.id, focus: focus.id, date: "2026-12-22" });
    assert.deepStrictEqual(a, b, sign.id + "/" + focus.id + " must reproduce from a shared link");
    assert.ok(a.old.verdict && a.new.verdict && a.old.verdict !== a.new.verdict);
    /* Body length floor lowered 80 -> 40 (Dec 31, 2026): Astra's
     * settled funnel lines (reel thread, TS 1798775326746229) are
     * deliberately short on the chart-limit pairs — "Separate
     * confirmed income from hoped-for income." is the whole body,
     * by her word. The floor still catches a stub or an empty
     * template; it no longer punishes her brevity. */
    assert.ok(a.old.body.length > 40 && a.new.body.length > 40);
    assert.ok(!/\{(\w+)\}/.test(a.old.body + a.new.body), "unfilled template in " + sign.id + "/" + focus.id);
    assert.ok(a.archetype && a.archetype.label, "archetype label present");
    const six = Object.keys(F.ASTRO_MASTERS);
    assert.ok(six.includes(a.old.master) && six.includes(a.new.master), "both sides named historical astrologers");
    assert.notStrictEqual(a.old.master, a.new.master, "two different masters");
    assert.strictEqual(a.old.label, a.old.master); assert.strictEqual(a.new.label, a.new.master);
    assert.ok(!/modern/i.test(a.old.label + a.new.label + a.old.doctrine + a.new.doctrine), "no generic modern side");
    assert.ok(a.headline.includes(a.old.master) && a.headline.includes(a.new.master), "headline names both masters");
    assert.ok(a.old.doctrine && a.old.method && a.new.doctrine && a.new.method, "both doctrines/methods shown");
    assert.ok(a.comparison && a.comparison.difference && a.comparison.why, "difference in doctrine highlighted");
    assert.strictEqual(a.choicePrompt, undefined, "no side-picking prompt");
  }
}

// Card entry works without a sign.
const card = F.verdictFor({ cardName: "The Moon", reversed: true, focus: "person", date: "2026-12-22" });
/* The headline is Astra's settled form (Dec 31, 2026): "Two ways
 * to consider your question — [masters], compared." The card's
 * name rides in the subject label, not the headline. */
assert.ok(card.subjectLabel.includes("The Moon"));
assert.ok(card.headline.includes("Two ways to consider your question"));
assert.ok(Object.keys(F.TAROT_MASTERS).includes(card.old.master));
assert.ok(Object.keys(F.TAROT_MASTERS).includes(card.new.master));
assert.notStrictEqual(card.old.master, card.new.master);
assert.strictEqual(card.archetype, null);

// Compatibility: both sides computed, recipient archetype present.
const pair = F.compatVerdict("scorpio", "taurus", "2026-12-22");
assert.ok(pair && pair.sides.length === 2 && pair.archetype.label);
assert.strictEqual(F.compatVerdict("scorpio", "nope"), null);
for (const a of F.SIGNS) for (const b of F.SIGNS) {
  const p = F.compatVerdict(a.id, b.id, "2026-12-22");
  assert.ok(p.old.verdict !== p.new.verdict, a.id + "+" + b.id);
  assert.ok(Object.keys(F.ASTRO_MASTERS).includes(p.old.master) && Object.keys(F.ASTRO_MASTERS).includes(p.new.master));
  assert.notStrictEqual(p.old.master, p.new.master);
}

// Archetype is stable per sign/focus/year and varies across signs.
assert.deepStrictEqual(F.archetypeFor("leo", "love", "2026-01-01"), F.archetypeFor("leo", "love", "2026-12-31"));
assert.strictEqual(F.archetypeFor("nope", "love"), null);

// Share / send URLs carry referral + UTM, never a birth date.
const v = F.verdictFor({ sign: "scorpio", focus: "person", date: "2026-12-22" });
const share = F.verdictShareUrl("https://fatedaily.app/", v);
assert.ok(share.includes("sign=scorpio") && !share.includes("choice="), "share link carries no side choice");
assert.ok(share.includes("utm_medium=verdict_card") && share.includes("ref=verdict-share"));
assert.ok(!/birth|dob/i.test(share));
const send = F.compatSendUrl("https://fatedaily.app/", "scorpio", "person");
assert.ok(send.includes("flow=compat") && send.includes("from=scorpio"));
assert.ok(send.includes("utm_medium=compat_send") && send.includes("ref=compat-send"));

// Round-trip: a shared link parses back to the same verdict inputs.
const parsed = F.parseParams(new URL(share).search);
assert.strictEqual(parsed.sign, "scorpio");
assert.strictEqual(parsed.choice, undefined);
assert.strictEqual(F.parseParams("?sign=scorpio&choice=old").choice, undefined, "legacy choice param ignored, not debated");
assert.strictEqual(parsed.date, "2026-12-22");
const parsedSend = F.parseParams(new URL(send).search);
assert.strictEqual(parsedSend.flow, "compat");
assert.strictEqual(parsedSend.from, "scorpio");

// Crafted params are sanitised away.
const evil = F.parseParams("?sign=<script>&focus=person&choice=maybe&utm_source=a%20b&card=999&flow=admin");
assert.strictEqual(evil.sign, undefined);
assert.strictEqual(evil.choice, undefined);
assert.strictEqual(evil.card, undefined);
assert.strictEqual(evil.flow, undefined);
assert.strictEqual(evil.focus, "person");

// Email signup is an honest mailto; paid checkout goes via the verify Worker.
const funnelSrcEarly = require("fs").readFileSync(__dirname + "/funnel.js", "utf8");
const mail = F.waitlistMailto({ email: "a@b.com", interest: "full-reading", signName: "Scorpio" });
assert.ok(mail.startsWith("mailto:fatedailyapp@gmail.com?"));
assert.ok(decodeURIComponent(mail).includes("$4.99"));
assert.strictEqual(F.WORKER_URL, "https://fate-daily-verify.fatedailyapp.workers.dev");
assert.strictEqual(F.SERVICES_URL, "https://fate-daily-services.fatedailyapp.workers.dev");
assert.ok(!funnelSrcEarly.includes("buy.stripe.com"), "no ungated Payment Link in funnel");
assert.ok(!/I chose/i.test(decodeURIComponent(mail)), "email signup carries no side choice");

console.log("funnel.test.js: all passing (" + F.SIGNS.length + " signs x " + F.FOCUSES.length + " focuses, compat pairs, share/send URLs, param sanitising, mailto email signup, Worker checkout)");

const fs = require("fs");
const funnelSrc = fs.readFileSync(__dirname + "/funnel.js", "utf8");
assert.ok(funnelSrc.indexOf("paidOfferHtml(v)") > funnelSrc.indexOf("doctrineHtml(v)"), "paid offer after comparison");
assert.ok(funnelSrc.includes("Illustrative sample dossier entry"), "honest paid sample present");
for (const label of ["Placement","House","Condition / dignity","Activated technique","Historical authority","Primary source","Interpretation","Method disagreement","Anthology, Book IV, chapter 11","Book II, chapters","not interchangeable","comparative dossier"]) {
  assert.ok(funnelSrc.includes(label), "dossier sample includes " + label);
}
assert.ok(!/cosmic energy|destiny unlocking|universe has a message/i.test(funnelSrc), "no generic cosmic copy in funnel");
assert.ok(funnelSrc.includes("all six astrologers") && funnelSrc.includes("eight tarot masters"), "sample names 14 masters");
const css = fs.readFileSync(__dirname + "/styles.css", "utf8");
assert.ok(/\.verdict-vs\{[^}]*top:0/.test(css) && !/\.verdict-vs\{[^}]*top:50%/.test(css), "compared badge on top border, not over text");
const analytics = require("./analytics.js");
assert.deepStrictEqual(analytics.sent.slice().sort(), ["checkout_start","comparison_complete","paid_offer_click","purchase_success"], "only four name-only stages leave the device");
for (const ev of ["comparison_complete","paid_offer_click","checkout_start","purchase_success"]) {
  assert.ok(analytics.allowed.includes(ev), "analytics allowlist includes " + ev);
  if (ev !== "purchase_success") assert.ok(funnelSrc.includes('track("' + ev + '"'), "funnel tracks " + ev);
}

// Defect 5 regression: the signup payload builder for the Worker's
// /subscribe route (the old mailto-only signup stored nothing).
assert.deepStrictEqual(F.buildSubscribePayload("  A@B.com ", { sign: "Leo", focus: "Money" }),
  { email: "a@b.com", sign: "Leo", focus: "Money" });
assert.strictEqual(F.buildSubscribePayload("not-an-email", {}), null);
assert.strictEqual(F.buildSubscribePayload("", {}), null);
assert.deepStrictEqual(F.buildSubscribePayload("a@b.com"), { email: "a@b.com", sign: "", focus: "" });
console.log("funnel.test.js subscribe payload OK");

// Purchase CTA hold (Astra work order A): the hold mechanism exists and
// is RESTORED (false) now that the P0 regression suites pass; the paid
// CTA renders normally.
assert.strictEqual(F.CHECKOUT_HOLD, false, "CTA hold restored after regression pass");
assert.ok(funnelSrc.includes("Sales are paused while we verify the paid delivery"),
  "hold branch swaps the CTA for the free comparison + pause notice");
console.log("funnel.test.js CTA hold OK");

/* The member's own sign, from the shared session (Mosaic's ruling,
 * Dec 31, 2026, 19:34 CST — one login carries memory through the
 * app): the sign step marks it only for a signed-in member whose
 * sign the funnel's own table knows. */
assert.deepStrictEqual(
  F.memberSignOf({ signedIn: true, sign: { id: "leo", name: "Leo" } }),
  { id: "leo", name: "Leo" },
  "a signed-in member's sign is theirs");
assert.strictEqual(F.memberSignOf({ signedIn: false, sign: { id: "leo", name: "Leo" } }), null,
  "a signed-out session marks nothing");
assert.strictEqual(F.memberSignOf({ signedIn: true, sign: { id: "ophiuchus", name: "?" } }), null,
  "a sign the funnel does not know marks nothing");
assert.strictEqual(F.memberSignOf(null), null, "no session, no mark");
console.log("funnel.test.js member sign OK");
