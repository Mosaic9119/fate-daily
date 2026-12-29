/* matrix.test.js — Astra's test matrix (work order B), all fictional,
 * no real charges: contrasting natal inputs, timezone/DST, tarot ID 0
 * and another card end to end, unknown birth time, checkout
 * cancellation/retry, server verification + entitlement paths. */
"use strict";
const assert = require("assert");
const Astro = require("./astro.js");
const Places = require("./places.js");
const Paid = require("./paid.js");
const Greats = require("./greats.js");
const Tarot = require("./tarot-greats.js");
const Deck = require("./deck.js");
const deps = { Astro, Greats, Tarot, deck: Deck };

(async function main() {
  /* 1 — Two contrasting natal inputs, incl. the Scorpio-ascendant case. */
  const fargo = Paid.buildReading({
    sign: "scorpio", focus: "money", question: "Will the contract land?",
    birthDate: "1985-01-01", birthTime: "03:30", timeKnown: true,
    placeName: "Fargo, ND", tz: "America/Chicago", lat: 46.8772, lon: -96.7898,
    cardName: "The Fool", date: "2026-12-28"
  }, deps);
  assert.strictEqual(fargo.chart.ascendant.sign, "Scorpio", "Fargo case: Scorpio rising");
  const nyc = Paid.buildReading({
    sign: "gemini", focus: "career", question: "Do I take the role?",
    birthDate: "1990-06-15", birthTime: "10:00", timeKnown: true,
    placeName: "New York, NY", tz: "America/New_York", lat: 40.7128, lon: -74.006,
    cardName: "The Tower", date: "2026-12-28"
  }, deps);
  assert.notStrictEqual(nyc.chart.ascendant.sign, "Scorpio");
  assert.notStrictEqual(fargo.masters[1].reading, nyc.masters[1].reading, "contrasting charts, contrasting readings");
  assert.ok(fargo.dossier && nyc.dossier, "both carry the dossier");

  /* 2 — Timezone / DST handling. */
  const jan = Places.localToUtc(1985, 1, 1, 3, 30, "America/Chicago");
  const jul = Places.localToUtc(1985, 7, 1, 3, 30, "America/Chicago");
  assert.strictEqual(jan.getUTCHours(), 9, "Chicago winter: CST = UTC-6 -> 09:30Z");
  assert.strictEqual(jul.getUTCHours(), 8, "Chicago summer: CDT = UTC-5 -> 08:30Z");
  const phxJan = Places.localToUtc(1985, 1, 1, 3, 30, "America/Phoenix");
  const phxJul = Places.localToUtc(1985, 7, 1, 3, 30, "America/Phoenix");
  assert.strictEqual(phxJan.getUTCHours(), 10, "Phoenix: MST year-round");
  assert.strictEqual(phxJul.getUTCHours(), 10, "Phoenix: no DST shift");
  /* DST transition day (US spring forward 2027-03-14): 03:30 exists (post-gap). */
  const dst = Places.localToUtc(2027, 3, 14, 3, 30, "America/Chicago");
  assert.strictEqual(dst.getUTCHours(), 8, "spring-forward day uses CDT");

  /* 3 — Tarot: ID 0 is The Fool, a VALID card, end to end; and another. */
  assert.strictEqual(Deck[0].name, "The Fool");
  const fool = Paid.buildReading({
    sign: "leo", focus: "self", cardName: "0", cardId: 0, reversed: false, date: "2026-12-28"
  }, deps);
  assert.strictEqual(fool.tarot.card.name, "The Fool", "ID 0 resolves to The Fool, not 'missing'");
  assert.strictEqual(fool.tarot.masters.length, 8, "all eight tarot masters read The Fool");
  assert.strictEqual(fool.data.cardId, 0, "card persisted by ID 0");
  assert.strictEqual(fool.data.cardName, "The Fool");
  const towerIdx = Deck.findIndex((c) => c.name === "The Tower");
  const tower = Paid.buildReading({
    sign: "leo", focus: "self", cardName: String(towerIdx), reversed: true, date: "2026-12-28"
  }, deps);
  assert.strictEqual(tower.tarot.card.name, "The Tower");
  assert.strictEqual(tower.data.cardId, towerIdx, "second card persisted by its ID");
  assert.strictEqual(tower.data.reversed, true, "orientation persisted");
  assert.strictEqual(tower.tarot.card.reversed, true, "orientation reaches the reading");

  /* 4 — Unknown birth time: no invented angles; forecast uses solar houses. */
  const noTime = Paid.buildReading({
    sign: "scorpio", focus: "money", birthDate: "1985-01-01", birthTime: "",
    timeKnown: false, yearAhead: true, year: 2027, cardName: "The Fool", date: "2026-12-28"
  }, deps);
  assert.strictEqual(noTime.chart.ascendant, null, "angles withheld when time unknown");
  assert.ok(noTime.forecast && noTime.forecast.houseBasis.includes("Solar houses"),
    "forecast honestly falls back to solar houses");

  /* 5 — Checkout cancellation / retry (client side, fake fetch). */
  const unpaidFetch = async () => ({ ok: true, status: 200, json: async () => ({ paid: false }) });
  assert.strictEqual(await Paid.verifySession("cs_test_cancelled", unpaidFetch), false,
    "cancelled/unpaid session does not unlock");
  const downFetch = async () => { throw new Error("network down"); };
  await assert.rejects(Paid.verifySession("cs_test_x", downFetch),
    "network failure rejects so the page can say 'could not verify', not 'unpaid'");
  assert.strictEqual(await Paid.verifySession("not-a-session", unpaidFetch), false,
    "malformed session id refused without a network call");
  const paidFetch = async () => ({ ok: true, status: 200, json: async () => ({ paid: true }) });
  assert.strictEqual(await Paid.verifySession("cs_test_retry", paidFetch), true,
    "retry with a paid session unlocks — cancellation is not sticky");

  /* 6 — Server verification + entitlement (Worker, stubbed Stripe). */
  const W = await import("./worker/verify.js");
  const realFetch = global.fetch;
  const sessions = {
    cs_paid: { payment_status: "paid", amount_total: 499, currency: "usd", metadata: { product: "full-masters-reading" } },
    cs_unpaid: { payment_status: "unpaid", amount_total: 499, currency: "usd", metadata: { product: "full-masters-reading" } },
    cs_wrongamt: { payment_status: "paid", amount_total: 100, currency: "usd", metadata: { product: "full-masters-reading" } },
    cs_school: { mode: "subscription", status: "complete", metadata: { product: "school-subscription" }, subscription: { status: "active" } },
    cs_school_pastdue: { mode: "subscription", status: "complete", metadata: { product: "school-subscription" }, subscription: { status: "past_due" } },
    cs_school_wrong: { mode: "subscription", status: "complete", metadata: { product: "full-masters-reading" }, subscription: { status: "active" } }
  };
  global.fetch = async (url) => {
    const id = String(url).split("/checkout/sessions/")[1].split("?")[0];
    const s = sessions[id];
    if (!s) return { ok: false, status: 404, json: async () => ({ error: "not found" }) };
    return { ok: true, status: 200, json: async () => s };
  };
  const env = { STRIPE_SECRET_KEY: "sk_test_fictional" };
  const call = (path) => W.default.fetch(new Request("https://x" + path), env);
  let res = await call("/verify?session_id=cs_paid");
  assert.strictEqual((await res.json()).paid, true, "paid Council session verifies");
  res = await call("/verify?session_id=cs_unpaid");
  assert.strictEqual((await res.json()).paid, false, "unpaid session refused");
  res = await call("/verify?session_id=cs_wrongamt");
  assert.strictEqual((await res.json()).paid, false, "wrong amount refused");
  res = await call("/verify?session_id=cs_missing");
  assert.strictEqual((await res.json()).paid, false, "unknown session refused");
  res = await call("/school-verify?session_id=cs_school");
  assert.strictEqual((await res.json()).entitled, true, "active University subscription entitles");
  res = await call("/school-verify?session_id=cs_school_pastdue");
  assert.strictEqual((await res.json()).entitled, false, "past-due subscription does not entitle");
  res = await call("/school-verify?session_id=cs_school_wrong");
  assert.strictEqual((await res.json()).entitled, false, "Council product does not entitle University");
  res = await call("/school-verify?session_id=cs_paid");
  assert.strictEqual((await res.json()).entitled, false, "one-off payment does not entitle University");
  global.fetch = realFetch;

  console.log("matrix.test.js OK — natal contrast, DST, Fool ID 0 + Tower, unknown time, cancel/retry, verify + entitlement");
})().catch((e) => { console.error(e); process.exit(1); });
