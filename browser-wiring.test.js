/* browser-wiring.test.js — the seams the Node unit tests cannot see.
 *
 * Perplexity's independent verification (Dec 29) failed the LIVE site on
 * three points that every require()-based suite passed, because all three
 * lived in browser load order and DOM state:
 *   1. The 2027 quiz drew Three of Swords; the paid page read The Fool —
 *      the checkout click re-gathered the page and the Tarot Greats
 *      select's untouched default overwrote the quiz's saved card.
 *   2. Checkout saved the birthplace blank — index.html loads paid.js
 *      BEFORE places.js, so the factory-captured Places was permanently
 *      undefined there and no city select was ever resolved.
 *   3. The paid page's 2027 forecast was empty — forecast.js looked for
 *      a bare `Astro` global that astro.js never sets (it publishes
 *      FateAstro), so FateForecast was undefined in the browser.
 * This suite loads the real scripts into a vm sandbox in each page's
 * real <script> order, with a stub DOM, and asserts the whole path. */
const assert = require("assert");
const fs = require("fs"), vm = require("vm"), path = require("path");

function makeSandbox() {
  const sandbox = {
    console, Promise, URLSearchParams, Intl, setTimeout, clearTimeout
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  return sandbox;
}
function load(sandbox, files) {
  files.forEach(function (f) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, f), "utf8"),
      sandbox, { filename: f });
  });
}
function fakeEl(value, attrs) {
  return {
    value: value == null ? "" : String(value),
    getAttribute: function (k) { return attrs && attrs[k] != null ? attrs[k] : null; },
    setAttribute: function () {},
    addEventListener: function () {}
  };
}
function stubStorage(sandbox) {
  const store = {};
  sandbox.localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  };
}

/* ---- Seam 3 + the reading.html path: scripts in reading.html order.
 * forecast.js must find the ephemeris under the name astro.js actually
 * publishes, and buildReading must deliver the 12-month forecast. ---- */
(function () {
  const s = makeSandbox();
  load(s, ["deck.js", "places.js", "astro.js", "greats.js",
    "tarot-greats.js", "forecast.js", "journal.js", "paid.js"]);
  assert.ok(s.FateForecast, "FateForecast is defined in the browser (was undefined: forecast.js looked for a bare `Astro` global)");
  assert.strictEqual(typeof s.FateForecast.computeForecast, "function");
  const r = s.FatePaid.buildReading({
    birthDate: "1990-06-15", birthTime: "08:30", timeKnown: true,
    placeName: "Fargo, ND", tz: "America/Chicago", lat: 46.8772, lon: -96.7898,
    focus: "money", yearAhead: true, year: 2027,
    cardName: "Three of Swords", date: "2026-12-29"
  }, { Astro: s.FateAstro, Greats: s.FateGreats, Tarot: s.FateTarotGreats, deck: s.TAROT_DECK });
  assert.ok(r.forecast && r.forecast.months.length === 12,
    "paid page delivers the real 12-month forecast (was null -> 'add your birth date' note)");
  assert.ok(r.chart && r.chart.ascendant, "Ascendant computed from the saved birthplace");
  assert.strictEqual(r.tarot.card.name, "Three of Swords");
  assert.strictEqual(r.tarot.masters.length, 8);
})();

/* ---- Seams 1 + 2: scripts in index.html order (paid.js FIRST, as the
 * page shipped), then the checkout gather against a stub DOM where the
 * visitor set the CHART form's city to New York, never touched the
 * Tarot Greats select (defaulting to The Fool), and already saved a
 * quiz record whose theme card is Three of Swords. ---- */
(function () {
  const s = makeSandbox();
  load(s, ["paid.js", "deck.js", "places.js", "astro.js", "forecast.js"]);
  stubStorage(s);
  const els = {
    "greats-city": fakeEl("0"),          // untouched default (Fargo)
    "chart-city": fakeEl("6"),           // visitor chose New York here
    "tg-card": fakeEl("The Fool")        // untouched Tarot Greats default
  };
  s.document = {
    getElementById: (id) => els[id] || null,
    addEventListener: () => {}
  };
  s.location = { search: "" };
  const P = s.FatePaid;
  assert.ok(P, "FatePaid loaded");

  const out = P.gatherFromPage();
  assert.ok(!out.cardName,
    "untouched #tg-card default is NOT gathered (was 'The Fool', overwriting the quiz card)");
  assert.strictEqual(out.placeName, "New York, NY",
    "the city the visitor actually picked survives checkout (was blank: Places undefined at paid.js load)");
  assert.strictEqual(out.tz, "America/New_York");
  assert.strictEqual(out.lat, 40.7128);
  assert.strictEqual(out.lon, -74.0060);

  /* The exact Perplexity sequence: quiz saves its draw, then the
   * checkout click saves gatherFromPage() over it. */
  const deck = s.TAROT_DECK;
  const sow = deck.filter((c) => c.name === "Three of Swords")[0];
  P.save(P.quizReadingPayload(
    { focus: "money", sign: { name: "Scorpio" }, birth: "1990-06-15", name: "Alex" },
    { card: sow, cardIndex: deck.indexOf(sow), reversed: false }));
  P.save(P.gatherFromPage());
  const rec = P.load();
  assert.strictEqual(rec.cardName, "Three of Swords",
    "quiz-drawn card survives the checkout gather (paid page read The Fool)");
  assert.strictEqual(rec.placeName, "New York, NY", "birthplace survives the checkout gather");
  assert.strictEqual(rec.tz, "America/New_York");
  assert.strictEqual(rec.yearAhead, true);

  /* A card the visitor genuinely picks in Tarot Greats (data-touched)
   * still gathers, with its orientation. */
  els["tg-card"] = fakeEl("The Tower", { "data-touched": "1" });
  els["tg-orientation"] = fakeEl("reversed");
  const out2 = P.gatherFromPage();
  assert.strictEqual(out2.cardName, "The Tower");
  assert.strictEqual(out2.reversed, true);
})();

/* ---- Perplexity re-run minor (Dec 29, 12:09 CST): a quiz-only buyer
 * never enters a birthplace, yet checkout saved the untouched Fargo
 * default and the paid page printed "Birthplace: Fargo, ND — local
 * birth time converted…". With every city select at its untouched
 * default and no birth fields filled, gather must save NO place. ---- */
(function () {
  const s = makeSandbox();
  load(s, ["paid.js", "deck.js", "places.js", "astro.js", "forecast.js"]);
  stubStorage(s);
  const els = {
    "greats-city": fakeEl("0"),
    "chart-city": fakeEl("0"),
    "tg-card": fakeEl("The Fool")
  };
  s.document = {
    getElementById: (id) => els[id] || null,
    addEventListener: () => {}
  };
  s.location = { search: "" };
  const out = s.FatePaid.gatherFromPage();
  assert.ok(!out.placeName,
    "untouched Fargo defaults with no birth form filled save no birthplace (was 'Fargo, ND')");
  assert.ok(!out.tz, "no timezone is invented for an untouched default place");
})();

/* ---- Perplexity PASS re-check (Dec 29 evening): the visitor enters a
 * birth TIME in the chart form but never touches any city list. The
 * old gather saved the untouched Fargo default anyway (its birth-fields
 * exception), so the paid reading computed a Fargo chart. An untouched
 * default is not a choice even with birth fields filled; a deliberate
 * Fargo pick (the select was actually moved: data-touched) still is. ---- */
(function () {
  const s = makeSandbox();
  load(s, ["paid.js", "deck.js", "places.js", "astro.js", "forecast.js"]);
  stubStorage(s);
  const els = {
    "greats-city": fakeEl("0"),
    "chart-city": fakeEl("0"),
    "chart-date": fakeEl("1990-06-15"),
    "chart-time": fakeEl("08:30"),
    "tg-card": fakeEl("The Fool")
  };
  s.document = {
    getElementById: (id) => els[id] || null,
    addEventListener: () => {}
  };
  s.location = { search: "" };
  const out = s.FatePaid.gatherFromPage();
  assert.strictEqual(out.birthTime, "08:30", "the entered birth time is gathered");
  assert.ok(!out.placeName,
    "birth time entered + city never touched saves NO birthplace (was 'Fargo, ND')");
  assert.ok(!out.tz, "no timezone is invented for the untouched default");

  /* The same form, but the visitor actually moved the chart city list
   * and settled on Fargo: that IS a choice and must save. */
  els["chart-city"] = fakeEl("0", { "data-touched": "1" });
  const out2 = s.FatePaid.gatherFromPage();
  assert.strictEqual(out2.placeName, "Fargo, ND",
    "a deliberate Fargo pick (select moved) still saves Fargo");
  assert.strictEqual(out2.tz, "America/Chicago");
})();

/* ---- Astra's independent recheck (Dec 29, 20:50 CST, on 2e952bf):
 * a NEW cross-form bug in gatherFromPage. The Chart form holds a full
 * profile — date 1990-06-15, time 08:30, Chicago picked, unknown-time
 * CHECKED — while the Greats form holds only a stale touched New York
 * city and an unchecked unknown box. The old gather mixed the forms:
 * it returned New York and timeKnown=true. All fields must come from
 * ONE profile atomically: Chicago, and time withheld. The mirror case
 * (full Greats profile, stale Chart city) must keep the Greats set. -- */
(function () {
  const s = makeSandbox();
  load(s, ["paid.js", "deck.js", "places.js", "astro.js", "forecast.js"]);
  stubStorage(s);
  const els = {
    "chart-date": fakeEl("1990-06-15"),
    "chart-time": fakeEl("08:30"),
    "chart-city": fakeEl("2", { "data-touched": "1" }),   // Chicago, IL
    "chart-unknown-time": fakeEl(""),
    "greats-city": fakeEl("6", { "data-touched": "1" }),  // stale New York
    "greats-unknown": fakeEl(""),
    "tg-card": fakeEl("The Fool")
  };
  els["chart-unknown-time"].checked = true;
  els["greats-unknown"].checked = false;
  s.document = {
    getElementById: (id) => els[id] || null,
    addEventListener: () => {}
  };
  s.location = { search: "" };
  const out = s.FatePaid.gatherFromPage();
  assert.strictEqual(out.birthDate, "1990-06-15");
  assert.strictEqual(out.birthTime, "08:30", "the active (chart) profile's time is gathered");
  assert.strictEqual(out.timeKnown, false,
    "the ACTIVE form's checked unknown-time box withholds the time (was true: the Greats checkbox won by existing first)");
  assert.strictEqual(out.placeName, "Chicago, IL",
    "the ACTIVE form's city is saved (was 'New York, NY' from the stale Greats form)");
  assert.strictEqual(out.tz, "America/Chicago");

  /* Mirror: full Greats profile (New York, time known), stale Chart
   * city (Chicago, touched) and a checked Chart unknown box that must
   * NOT leak into the Greats profile. */
  const s2 = makeSandbox();
  load(s2, ["paid.js", "deck.js", "places.js", "astro.js", "forecast.js"]);
  stubStorage(s2);
  const els2 = {
    "greats-date": fakeEl("1985-01-01"),
    "greats-time": fakeEl("03:30"),
    "greats-city": fakeEl("6", { "data-touched": "1" }),  // New York
    "greats-unknown": fakeEl(""),
    "chart-city": fakeEl("2", { "data-touched": "1" }),   // stale Chicago
    "chart-unknown-time": fakeEl(""),
    "tg-card": fakeEl("The Fool")
  };
  els2["greats-unknown"].checked = false;
  els2["chart-unknown-time"].checked = true;
  s2.document = {
    getElementById: (id) => els2[id] || null,
    addEventListener: () => {}
  };
  s2.location = { search: "" };
  const out2 = s2.FatePaid.gatherFromPage();
  assert.strictEqual(out2.birthDate, "1985-01-01");
  assert.strictEqual(out2.timeKnown, true,
    "the Greats profile's own unchecked unknown box keeps its time known (the Chart checkbox must not leak in)");
  assert.strictEqual(out2.placeName, "New York, NY",
    "the ACTIVE (greats) profile's city is saved, not the stale Chart city");
  assert.strictEqual(out2.tz, "America/New_York");
})();

console.log("browser-wiring.test.js OK");
