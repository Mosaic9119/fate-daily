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
    removeItem: (k) => { delete store[k]; },
    /* Real Storage also enumerates (length / key) — clearLocalReading
       walks the keys, and a stub without them silently cleared
       nothing (Behavior 0c's sign-out assertion caught it). */
    get length() { return Object.keys(store).length; },
    key: (i) => Object.keys(store)[i] || null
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

/* ---- Checkout in in-app browsers (Dec 31, ~16:00 CST): Mosaic's
 * $4.99 tap inside Instagram's WKWebView sat on "Opening secure
 * checkout…" forever — and when he reopened the Emporium, the
 * preserved page was STILL frozen in that state. Three behaviors:
 *   1. If location.assign is swallowed, a tappable fallback link to
 *      the Stripe URL appears and the button restores.
 *   2. If navigation proceeds (pagehide fires), no fallback appears.
 *   3. A button found frozen in the busy state heals itself on page
 *      load and on pageshow. ---- */
function FakeEl(tag) {
  this.tagName = tag; this.children = []; this.parentNode = null;
  this.attrs = {}; this.textContent = ""; this.disabled = false;
  this.className = ""; this.href = "";
}
FakeEl.prototype.setAttribute = function (k, v) { this.attrs[k] = String(v); };
FakeEl.prototype.getAttribute = function (k) {
  return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null;
};
FakeEl.prototype.removeAttribute = function (k) { delete this.attrs[k]; };
FakeEl.prototype.appendChild = function (c) {
  c.parentNode = this; this.children.push(c); return c;
};
FakeEl.prototype.querySelector = function (sel) {
  const m = /\[([a-z-]+)\]/.exec(sel);
  const attr = m && m[1];
  for (let i = 0; i < this.children.length; i++) {
    const c = this.children[i];
    if (attr && c.getAttribute && c.getAttribute(attr) !== null) return c;
    const deep = c.querySelector && c.querySelector(sel);
    if (deep) return deep;
  }
  return null;
};
FakeEl.prototype.querySelectorAll = function () { return []; };
FakeEl.prototype.closest = function () {
  return this.getAttribute("data-checkout-interest") !== null ? this : null;
};
function makeCheckoutPage(s, opts) {
  opts = opts || {};
  const docHandlers = {}, winHandlers = {};
  const host = new FakeEl("div");
  const btn = new FakeEl("button");
  btn.setAttribute("data-checkout-interest", "full-reading");
  btn.className = opts.btnClass || "btn btn-gold";
  btn.textContent = opts.label || "Get the Council of Masters — $4.99";
  host.appendChild(btn);
  let note = null;
  if (opts.withNote) {
    note = new FakeEl("p");
    note.setAttribute("data-checkout-status", "");
    note.textContent = opts.noteText || "";
    host.appendChild(note);
  }
  let sumHost = null;
  if (opts.withSummary) {
    sumHost = new FakeEl("div");
    sumHost.setAttribute("data-checkout-summary", "");
  }
  s.document = {
    readyState: "complete",
    addEventListener: (t, fn) => { (docHandlers[t] = docHandlers[t] || []).push(fn); },
    createElement: (tag) => new FakeEl(tag),
    getElementById: () => null,
    querySelectorAll: (sel) => {
      if (sel === "[data-checkout-interest]") return [btn];
      if (sel === "[data-checkout-summary]") return sumHost ? [sumHost] : [];
      return [];
    }
  };
  s.addEventListener = (t, fn) => { (winHandlers[t] = winHandlers[t] || []).push(fn); };
  s.location = { search: opts.search || "", assign: opts.assign || function () {} };
  if (opts.fetchImpl) s.fetch = opts.fetchImpl;
  stubStorage(s);
  return { docHandlers, winHandlers, host, btn, note, sumHost };
}
const STRIPE_URL = "https://checkout.stripe.com/c/pay/cs_test123";
const okStripeFetch = () => Promise.resolve({
  ok: true, status: 200, json: async () => ({ url: STRIPE_URL })
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* Behavior 3a: a page preserved in the frozen state (busy label, no
 * recorded label — the pre-fix code) heals on load. */
(function () {
  const s = makeSandbox();
  const page = makeCheckoutPage(s, { withNote: true, noteText: "stale" });
  page.btn.disabled = true;
  page.btn.setAttribute("aria-busy", "true");
  page.btn.textContent = "Opening secure checkout…";
  load(s, ["paid.js"]); // auto-init runs the reset
  assert.strictEqual(page.btn.textContent, "Get the Council of Masters — $4.99",
    "frozen button restores its normal label on load");
  assert.strictEqual(page.btn.disabled, false, "frozen button is re-enabled on load");
  assert.strictEqual(page.btn.getAttribute("aria-busy"), null,
    "frozen button loses aria-busy on load");
  assert.strictEqual(page.note.textContent, "", "the stale status line clears on load");
})();

/* Behavior 3b: pageshow heals a button frozen after load, restoring
 * the label recorded for IT (the link-style button keeps its own
 * wording), and a healthy button is left untouched. */
(function () {
  const s = makeSandbox();
  const page = makeCheckoutPage(s, {
    btnClass: "link-btn", label: "Get it via Stripe checkout"
  });
  load(s, ["paid.js"]);
  assert.strictEqual(page.btn.textContent, "Get it via Stripe checkout",
    "a healthy button is not rewritten on load");
  assert.strictEqual(page.btn.getAttribute("data-checkout-label"),
    "Get it via Stripe checkout", "the healthy label is recorded at load");
  page.btn.disabled = true;
  page.btn.setAttribute("aria-busy", "true");
  page.btn.textContent = "Opening secure checkout…";
  (page.winHandlers.pageshow || []).forEach((fn) => fn({ persisted: true }));
  assert.strictEqual(page.btn.textContent, "Get it via Stripe checkout",
    "pageshow restores the button's own recorded label");
  assert.strictEqual(page.btn.disabled, false, "pageshow re-enables the button");
  assert.strictEqual(page.btn.getAttribute("aria-busy"), null);
})();

/* Behaviors 1 + 2: the click flow against a swallowed navigation and
 * against a navigation that actually leaves. */
(async () => {
  /* 0 — the empty order never reaches Stripe (Perplexity's phone
   * test, Jan 1, 2027): a page carrying no sign, no question and
   * no birth details — the state his signed-out tap was in — must
   * stop at the button: no /checkout call, no navigation, the
   * button untouched, and the status line saying what is missing
   * and that nothing was charged. */
  {
    const s = makeSandbox();
    let fetchCalls = 0;
    const assigned = [];
    const page = makeCheckoutPage(s, {
      withNote: true,
      fetchImpl: () => {
        fetchCalls++;
        return Promise.resolve({
          ok: true, status: 200, json: async () => ({ url: STRIPE_URL })
        });
      },
      assign: (u) => { assigned.push(u); }
    });
    load(s, ["paid.js"]);
    page.docHandlers.click.forEach((fn) =>
      fn({ target: page.btn, preventDefault: function () {} }));
    await sleep(50);
    assert.strictEqual(fetchCalls, 0, "an empty order makes no /checkout call");
    assert.deepStrictEqual(assigned, [], "an empty order attempts no navigation");
    assert.strictEqual(page.btn.disabled, false, "the blocked button stays live");
    assert.strictEqual(page.btn.textContent, "Get the Council of Masters — $4.99",
      "the blocked button keeps its label");
    assert.ok(/Nothing to read yet/.test(page.note.textContent) &&
      /not been charged/.test(page.note.textContent),
      "the status line names the block and the no-charge fact");
  }
  /* 0b — the FRESH form shows nothing chosen, and its tap is the
   * empty tap (correction round, Mosaic's phone test, Jan 1, 2027,
   * 19:39 CST): Behavior 0 modelled a page with no summary at all,
   * but the real order box renders the checkout summary — whose
   * sign select opened on "Not set" and whose topic select had no
   * empty option, so "The person on my mind" sat in the box looking
   * chosen and the refusal never appeared for him. With the summary
   * rendered, a fresh form must open BOTH selects on their empty
   * placeholders (selected, value ""), no sign and no topic marked
   * chosen — and the tap must still stop at the button. A sign the
   * visitor actually carries (here the verdict's URL param, the
   * same road a summary pick takes into the draft) renders chosen
   * instead of the placeholder, and its tap goes through. */
  {
    const s = makeSandbox();
    let fetchCalls = 0;
    const assigned = [];
    const page = makeCheckoutPage(s, {
      withNote: true, withSummary: true,
      fetchImpl: () => {
        fetchCalls++;
        return Promise.resolve({
          ok: true, status: 200, json: async () => ({ url: STRIPE_URL })
        });
      },
      assign: (u) => { assigned.push(u); }
    });
    load(s, ["paid.js"]);
    const html = page.sumHost.innerHTML;
    assert.ok(typeof html === "string" && html.indexOf("checkout-summary") >= 0,
      "the summary renders beside the button");
    assert.ok(html.includes('<option value="" selected>Choose your sign</option>'),
      "a fresh sign select opens on the empty placeholder, marked selected");
    assert.ok(!/value="(aries|taurus|gemini|cancer|leo|virgo|libra|scorpio|sagittarius|capricorn|aquarius|pisces)" selected/.test(html),
      "no sign is marked chosen on a fresh form");
    assert.ok(html.includes('<option value="" selected>What is this about?</option>'),
      "a fresh topic select opens on its empty placeholder, marked selected");
    assert.ok(!/value="(person|love|money|career|self)" selected/.test(html),
      "no topic is marked chosen on a fresh form");
    page.docHandlers.click.forEach((fn) =>
      fn({ target: page.btn, preventDefault: function () {} }));
    await sleep(50);
    assert.strictEqual(fetchCalls, 0,
      "the untouched form's tap makes no /checkout call");
    assert.deepStrictEqual(assigned, [],
      "the untouched form's tap attempts no navigation");
    assert.ok(/Nothing to read yet/.test(page.note.textContent) &&
      /not been charged/.test(page.note.textContent),
      "the untouched form's tap shows the refusal beside the button");
  }
  {
    const s = makeSandbox();
    let fetchCalls = 0;
    const assigned = [];
    const page = makeCheckoutPage(s, {
      withNote: true, withSummary: true, search: "?sign=leo",
      fetchImpl: () => {
        fetchCalls++;
        return Promise.resolve({
          ok: true, status: 200, json: async () => ({ url: STRIPE_URL })
        });
      },
      assign: (u) => { assigned.push(u); }
    });
    load(s, ["paid.js"]);
    const html = page.sumHost.innerHTML;
    assert.ok(html.includes('<option value="leo" selected>Leo</option>'),
      "a carried sign renders chosen in the summary");
    assert.ok(!html.includes('<option value="" selected>Choose your sign</option>'),
      "the placeholder is not marked selected once a sign is carried");
    page.docHandlers.click.forEach((fn) =>
      fn({ target: page.btn, preventDefault: function () {} }));
    await sleep(60);
    assert.strictEqual(fetchCalls, 1,
      "a chosen sign lets the tap reach the /checkout call");
    assert.deepStrictEqual(assigned, [STRIPE_URL],
      "a chosen sign lets the tap navigate to checkout");
  }
  /* 0c — the order box carries its OWN birth boxes (Mosaic's phone
   * catch, Jan 1, 2027, 20:27 CST): "There's no birthday input to
   * calculate either." The refusal and the summary both pointed at
   * "the chart form above" — a different feature's form — while the
   * order box itself held no birth input, and the summary's edits
   * could not carry birth fields at all. Worse, traced while fixing:
   * for an order-box-only visitor (no prior draft, empty gather) the
   * click handler dropped the summary's edits entirely, because
   * save(gather) returned null and the edits were applied only over
   * a draft. Now: a fresh guest sees the summary's own date, time
   * and birthplace boxes — date and time empty, birthplace empty
   * with its placeholder (no preset place, never Fargo); typing a
   * birth date there refreshes the summary's birth line in place,
   * the tap goes through, and the sealed order carries the date
   * typed in the box. Sign-out clearing (clearLocalReading, the
   * account page's sign-out call) removes it like any draft. */
  {
    const s = makeSandbox();
    let fetchCalls = 0;
    const assigned = [];
    const page = makeCheckoutPage(s, {
      withNote: true, withSummary: true,
      fetchImpl: () => {
        fetchCalls++;
        return Promise.resolve({
          ok: true, status: 200, json: async () => ({ url: STRIPE_URL })
        });
      },
      assign: (u) => { assigned.push(u); }
    });
    /* The stub summary host parses its own rendered HTML for the
     * summary inputs — stable objects per render, the way live DOM
     * elements hold a typed value — so the test can type into them
     * the way a visitor does. */
    const host = page.sumHost;
    host._line = { textContent: "" };
    host._cacheHtml = null;
    host._cache = null;
    host.querySelector = function (sel) {
      return sel === "[data-sum-birth-line]" ? host._line : null;
    };
    host.querySelectorAll = function (sel) {
      if (sel !== "[data-sum]") return [];
      if (host._cache && host._cacheHtml === host.innerHTML) return host._cache;
      const found = [];
      const re = /<(input|select)\b[^>]*?data-sum="([a-zA-Z]+)"[^>]*?>/g;
      let m;
      while ((m = re.exec(host.innerHTML || ""))) {
        const tagText = m[0], key = m[2];
        const valM = /value="([^"]*)"/.exec(tagText);
        const typeM = /type="([a-z]+)"/.exec(tagText);
        const el = {
          value: valM ? valM[1] : "",
          type: typeM ? typeM[1] : (m[1] === "select" ? "select-one" : "text"),
          checked: / checked/.test(tagText),
          _h: {},
          getAttribute: (k) => (k === "data-sum" ? key : null),
          addEventListener: function (t, fn) {
            (this._h[t] = this._h[t] || []).push(fn);
          },
          closest: () => host
        };
        if (m[1] === "select") {
          const rest = (host.innerHTML || "").slice(m.index);
          const selM = /<option value="([^"]*)" selected/.exec(rest);
          el.value = selM ? selM[1] : "";
        }
        found.push(el);
      }
      host._cacheHtml = host.innerHTML;
      host._cache = found;
      return found;
    };
    load(s, ["paid.js"]);
    const html = host.innerHTML;
    assert.ok(/<input type="date" data-sum="birthDate" value="">/.test(html),
      "the order box renders its own birth-date box, empty for a fresh guest");
    assert.ok(/<input type="time" data-sum="birthTime" value="">/.test(html),
      "the order box renders its own birth-time box, empty");
    assert.ok(/<input type="text" data-sum="placeName"[^>]*?value=""[^>]*?placeholder="City, region/.test(html),
      "the order box renders its own birthplace box, empty with a placeholder");
    assert.ok(html.indexOf("Fargo") < 0,
      "no place is pre-filled in the order box — never a silent Fargo");
    assert.ok(/add your birth date in the box just above/.test(html),
      "the summary's no-details line points at the box in this summary, not another form");
    const inputs = host.querySelectorAll("[data-sum]");
    const dateInput = inputs.filter((i) => i.getAttribute("data-sum") === "birthDate")[0];
    assert.ok(dateInput, "the birth-date box is wired");
    dateInput.value = "1990-06-15";
    (dateInput._h.change || []).forEach((fn) => fn({ target: dateInput }));
    assert.ok(/date 1990-06-15/.test(host._line.textContent),
      "typing the date refreshes the summary's birth line in place");
    page.docHandlers.click.forEach((fn) =>
      fn({ target: page.btn, preventDefault: function () {} }));
    await sleep(60);
    assert.strictEqual(fetchCalls, 1,
      "a birth date typed in the order box lets the tap reach the /checkout call");
    assert.deepStrictEqual(assigned, [STRIPE_URL],
      "the tap navigates to checkout on the strength of the boxed birth date");
    const saved = s.FatePaid.load();
    assert.ok(saved && saved.birthDate === "1990-06-15",
      "the sealed order carries the birth date typed in the order box");
    s.FatePaid.clearLocalReading();
    assert.strictEqual(s.FatePaid.load(), null,
      "sign-out clearing removes the boxed birth date with the draft");
  }
  /* 0d — the order box's birthplace SPEAKS BACK (Mosaic's
   * recording, Jan 1, 2027, 23:01 CST): he typed "San", then
   * "Bis", in the summary's Birthplace box and got silence — no
   * suggestions, and the birth line never acknowledged a place.
   * The dropdown and resolution note lived only in wireBirthplace,
   * wired by id to the static account/profile/forum forms; the
   * summary's field is rendered fresh by data-sum and was never
   * wired. Now it carries the same behavior: suggestions as the
   * buyer types, selection by mousedown AND by click (tap /
   * keyboard), a resolution note under the field, the birth line
   * refreshed in place per keystroke, and a resolved place
   * acknowledged even while the birth date is still missing. */
  function enhanceSummaryHost(host) {
    host._line = { textContent: "" };
    host._note = { textContent: "" };
    host._box = {
      hidden: true, innerHTML: "", _btnHtml: null, _btns: null,
      querySelectorAll: function (sel) {
        if (sel !== "[data-place]") return [];
        if (this._btns && this._btnHtml === this.innerHTML) return this._btns;
        const found = [];
        const re = /<button type="button" data-place="(\d+)">[^<]*<\/button>/g;
        let m;
        while ((m = re.exec(this.innerHTML || ""))) {
          const idx = m[1];
          found.push({
            _h: {},
            getAttribute: (k) => (k === "data-place" ? idx : null),
            addEventListener: function (t, fn) {
              (this._h[t] = this._h[t] || []).push(fn);
            }
          });
        }
        this._btnHtml = this.innerHTML;
        this._btns = found;
        return found;
      }
    };
    host.querySelector = function (sel) {
      if (sel === "[data-sum-birth-line]") return host._line;
      if (sel === "[data-sum-place-note]") return host._note;
      if (sel === "[data-sum-place-box]") return host._box;
      return null;
    };
    host._cacheHtml = null;
    host._cache = null;
    host.querySelectorAll = function (sel) {
      if (sel !== "[data-sum]") return [];
      if (host._cache && host._cacheHtml === host.innerHTML) return host._cache;
      const found = [];
      const re = /<(input|select)\b[^>]*?data-sum="([a-zA-Z]+)"[^>]*?>/g;
      let m;
      while ((m = re.exec(host.innerHTML || ""))) {
        const tagText = m[0], key = m[2];
        const valM = /value="([^"]*)"/.exec(tagText);
        const typeM = /type="([a-z]+)"/.exec(tagText);
        const el = {
          value: valM ? valM[1] : "",
          type: typeM ? typeM[1] : (m[1] === "select" ? "select-one" : "text"),
          checked: / checked/.test(tagText),
          _h: {},
          getAttribute: (k) => (k === "data-sum" ? key : null),
          addEventListener: function (t, fn) {
            (this._h[t] = this._h[t] || []).push(fn);
          },
          closest: () => host
        };
        if (m[1] === "select") {
          const rest = (host.innerHTML || "").slice(m.index);
          const selM = /<option value="([^"]*)" selected/.exec(rest);
          el.value = selM ? selM[1] : "";
        }
        found.push(el);
      }
      host._cacheHtml = host.innerHTML;
      host._cache = found;
      return found;
    };
    return host;
  }
  function sumInput(host, key) {
    return host.querySelectorAll("[data-sum]")
      .filter((i) => i.getAttribute("data-sum") === key)[0];
  }
  {
    const s = makeSandbox();
    let fetchCalls = 0;
    const assigned = [];
    const page = makeCheckoutPage(s, {
      withNote: true, withSummary: true,
      fetchImpl: () => {
        fetchCalls++;
        return Promise.resolve({
          ok: true, status: 200, json: async () => ({ url: STRIPE_URL })
        });
      },
      assign: (u) => { assigned.push(u); }
    });
    const host = enhanceSummaryHost(page.sumHost);
    load(s, ["paid.js", "places.js"]);
    s.FatePlaces.registerGazetteer({
      text: "Bismarck, ND\t46.808\t-100.784\t0",
      tz: ["America/Chicago"]
    });
    assert.ok(host.innerHTML.includes("data-sum-place-box") &&
      host.innerHTML.includes("data-sum-place-note"),
      "the summary renders the birthplace suggestion box and note");
    const placeInput = sumInput(host, "placeName");
    assert.ok(placeInput, "the birthplace box is present");
    placeInput.value = "Bis";
    (placeInput._h.input || []).forEach((fn) => fn({ target: placeInput }));
    await sleep(220);
    assert.strictEqual(host._box.hidden, false,
      "typing \"Bis\" opens the suggestion box");
    assert.ok(host._box.innerHTML.includes("Bismarck, ND"),
      "typing \"Bis\" surfaces the Bismarck suggestion");
    assert.ok(/Not a place on the list/.test(host._note.textContent),
      "mid-typing, the note says the text is not a resolved place yet");
    assert.ok(/not a place on the list/.test(host._line.textContent) &&
      /Missing: birth date/.test(host._line.textContent),
      "mid-typing, the birth line acknowledges the text and still names the missing date");
    const btns = host._box.querySelectorAll("[data-place]");
    assert.strictEqual(btns.length, 1, "one suggestion is offered");
    (btns[0]._h.mousedown || []).forEach((fn) =>
      fn({ preventDefault: function () {} }));
    assert.strictEqual(placeInput.value, "Bismarck, ND",
      "mousedown on the suggestion puts the resolved place in the box");
    assert.ok(/Chart place: Bismarck, ND/.test(host._note.textContent),
      "the note names the resolved place");
    assert.ok(/place Bismarck, ND given/.test(host._line.textContent) &&
      /missing: birth date/.test(host._line.textContent),
      "the line acknowledges the resolved place while the date is still missing");
    assert.strictEqual(host._box.hidden, true,
      "the suggestion box closes after the pick");
    const dateInput = sumInput(host, "birthDate");
    dateInput.value = "1990-06-15";
    (dateInput._h.change || []).forEach((fn) => fn({ target: dateInput }));
    assert.ok(/date 1990-06-15/.test(host._line.textContent) &&
      /Bismarck, ND/.test(host._line.textContent),
      "with the date added, the line carries date and resolved place together");
    page.docHandlers.click.forEach((fn) =>
      fn({ target: page.btn, preventDefault: function () {} }));
    await sleep(60);
    assert.strictEqual(fetchCalls, 1, "the tap reaches the /checkout call");
    assert.deepStrictEqual(assigned, [STRIPE_URL]);
    const saved = s.FatePaid.load();
    assert.ok(saved && saved.birthDate === "1990-06-15",
      "the sealed order carries the boxed birth date");
    assert.strictEqual(saved.lat, 46.808,
      "the picked place stores its real latitude on the draft");
    assert.strictEqual(saved.lon, -100.784,
      "the picked place stores its real longitude on the draft");
  }
  {
    /* The click route (tap / keyboard) selects too, and text that
     * matches nothing stays honest: no suggestions, the note and
     * line say the reading will ask rather than guess, and the
     * sealed order keeps the buyer's words with NO coordinates. */
    const s = makeSandbox();
    let fetchCalls = 0;
    const page = makeCheckoutPage(s, {
      withNote: true, withSummary: true,
      fetchImpl: () => {
        fetchCalls++;
        return Promise.resolve({
          ok: true, status: 200, json: async () => ({ url: STRIPE_URL })
        });
      },
      assign: () => {}
    });
    const host = enhanceSummaryHost(page.sumHost);
    load(s, ["paid.js", "places.js"]);
    s.FatePlaces.registerGazetteer({
      text: "Bismarck, ND\t46.808\t-100.784\t0",
      tz: ["America/Chicago"]
    });
    const placeInput = sumInput(host, "placeName");
    placeInput.value = "Bis";
    (placeInput._h.input || []).forEach((fn) => fn({ target: placeInput }));
    await sleep(220);
    const btns = host._box.querySelectorAll("[data-place]");
    assert.strictEqual(btns.length, 1);
    (btns[0]._h.click || []).forEach((fn) =>
      fn({ preventDefault: function () {} }));
    assert.strictEqual(placeInput.value, "Bismarck, ND",
      "click (tap / keyboard) on the suggestion selects it too");
    placeInput.value = "Zxqvville";
    (placeInput._h.input || []).forEach((fn) => fn({ target: placeInput }));
    await sleep(220);
    assert.strictEqual(host._box.hidden, true,
      "text matching nothing opens no suggestion box");
    assert.ok(/Not a place on the list/.test(host._note.textContent),
      "the note states the unresolved state");
    assert.ok(/ask rather than guess/.test(host._line.textContent) &&
      /Missing: birth date/.test(host._line.textContent),
      "the line says the reading will ask rather than guess, date still missing");
    const signInput = sumInput(host, "sign");
    signInput.value = "leo";
    (signInput._h.change || []).forEach((fn) => fn({ target: signInput }));
    page.docHandlers.click.forEach((fn) =>
      fn({ target: page.btn, preventDefault: function () {} }));
    await sleep(60);
    assert.strictEqual(fetchCalls, 1, "a sign lets the tap reach checkout");
    const saved = s.FatePaid.load();
    assert.ok(saved, "the order sealed");
    assert.strictEqual(saved.placeName, "Zxqvville",
      "the sealed order keeps the buyer's own words for an unresolved place");
    assert.strictEqual(saved.lat, null,
      "an unresolved place stores NO coordinates — nothing is invented");
    assert.strictEqual(saved.tz, "",
      "an unresolved place stores no zone");
  }
  /* 1 — assign() is swallowed by the webview: fallback link appears. */
  {
    const s = makeSandbox();
    const assigned = [];
    const page = makeCheckoutPage(s, {
      search: "?sign=leo",
      fetchImpl: okStripeFetch,
      assign: (u) => { assigned.push(u); }
    });
    s.FATE_CHECKOUT_NAV_MS = 40;
    load(s, ["paid.js"]);
    page.docHandlers.click.forEach((fn) =>
      fn({ target: page.btn, preventDefault: function () {} }));
    await sleep(10);
    assert.deepStrictEqual(assigned, [STRIPE_URL],
      "the click still attempts the script-driven navigation first");
    assert.strictEqual(page.btn.textContent, "Opening secure checkout…",
      "button is on the busy label while navigation is attempted");
    await sleep(150);
    const link = page.host.querySelector("[data-checkout-fallback]");
    assert.ok(link, "a fallback link appears when navigation is swallowed");
    assert.strictEqual(link.href, STRIPE_URL,
      "the fallback link points at the Stripe checkout URL");
    assert.strictEqual(link.textContent, "Tap to continue to secure checkout");
    assert.strictEqual(page.btn.disabled, false,
      "the button is restored when the fallback appears");
    assert.strictEqual(page.btn.textContent, "Get the Council of Masters — $4.99",
      "the button's normal label is restored when the fallback appears");
    assert.strictEqual(page.btn.getAttribute("aria-busy"), null);
    const note = page.host.querySelector("[data-checkout-status]");
    assert.ok(note && /you have not been charged/.test(note.textContent),
      "the fallback keeps the no-charge honesty wording");
  }
  /* 2 — navigation proceeds (pagehide fires): no fallback, ever. */
  {
    const s = makeSandbox();
    let page;
    page = makeCheckoutPage(s, {
      search: "?sign=leo",
      fetchImpl: okStripeFetch,
      assign: () => {
        (page.winHandlers.pagehide || []).forEach((fn) => fn({}));
      }
    });
    s.FATE_CHECKOUT_NAV_MS = 40;
    load(s, ["paid.js"]);
    page.docHandlers.click.forEach((fn) =>
      fn({ target: page.btn, preventDefault: function () {} }));
    await sleep(150);
    assert.strictEqual(page.host.querySelector("[data-checkout-fallback]"), null,
      "no fallback link when the navigation actually leaves the page");
    assert.strictEqual(page.btn.textContent, "Opening secure checkout…",
      "the departing page is left exactly as it was");
  }
  /* 3 — Idempotent checkout (Astra, Dec 31, 16:31): the navigation
   * was swallowed, the fallback restored the button, and the visitor
   * taps AGAIN. The second tap is the same order retrying — it must
   * re-offer the URL already obtained, never mint a second Stripe
   * session (the /checkout fetch fires exactly once). The gather
   * carries a sign (the verdict's URL params), so the checkout save
   * seals a real draft whose identity the retry can match. */
  {
    const s = makeSandbox();
    let fetchCalls = 0;
    const countingFetch = () => {
      fetchCalls++;
      return Promise.resolve({
        ok: true, status: 200, json: async () => ({ url: STRIPE_URL })
      });
    };
    const page = makeCheckoutPage(s, {
      search: "?sign=leo",
      fetchImpl: countingFetch,
      assign: () => {}
    });
    s.FATE_CHECKOUT_NAV_MS = 40;
    load(s, ["paid.js"]);
    page.docHandlers.click.forEach((fn) =>
      fn({ target: page.btn, preventDefault: function () {} }));
    await sleep(150);
    assert.strictEqual(fetchCalls, 1,
      "the first tap creates the checkout session");
    assert.ok(page.host.querySelector("[data-checkout-fallback]"),
      "the swallowed navigation produced the fallback link");
    page.docHandlers.click.forEach((fn) =>
      fn({ target: page.btn, preventDefault: function () {} }));
    await sleep(150);
    assert.strictEqual(fetchCalls, 1,
      "the retry tap re-offers the same session — no second /checkout call");
    const link2 = page.host.querySelector("[data-checkout-fallback]");
    assert.ok(link2, "the fallback link is offered again on the retry");
    assert.strictEqual(link2.href, STRIPE_URL,
      "the retry offers the SAME checkout URL, not a new session");
  }
  /* ---- Reading page saved-details disclosure (Mosaic, Dec 31,
   * 2026): his test purchase verified and the page silently rebuilt
   * the reading from details saved on his phone the day before
   * (Aries · the person on my mind · a card dated Dec 30). The saved
   * path must now say so at the top of the reading; the fresh-device
   * branch keeps its own explanation and gains no disclosure. ---- */
  function makeReadingPage(s) {
    const app = { innerHTML: "" };
    const formHost = { innerHTML: "" };
    s.document = {
      readyState: "complete",
      addEventListener: () => {},
      createElement: (tag) => new FakeEl(tag),
      getElementById: (id) =>
        id === "reading-app" ? app :
        id === "reading-form-host" ? formHost : null,
      querySelectorAll: () => []
    };
    s.addEventListener = () => {};
    s.location = { search: "?session_id=cs_test_reading1" };
    s.fetch = () => Promise.resolve({
      ok: true, status: 200, json: async () => ({ paid: true })
    });
    stubStorage(s);
    return { app, formHost };
  }
  const READING_SCRIPTS = ["deck.js", "places.js", "astro.js", "greats.js",
    "tarot-greats.js", "forecast.js", "journal.js", "paid.js"];
  /* Saved path, full record: disclosure at the top, naming the saved
   * sign, focus and card-drawn date; re-personalize stays reachable.
   * The record is seeded as the session's ORDER SNAPSHOT — the real
   * sequence (checkout binds the sealed record to its Stripe
   * session; the reading page renders that snapshot). Seeding the
   * global draft instead was the pre-fix setup: the page no longer
   * reads the global record at all (Astra's retest, Dec 31, 17:32). */
  {
    const s = makeSandbox();
    const page = makeReadingPage(s);
    load(s, READING_SCRIPTS);
    s.FatePaid.saveOrderSnapshot("cs_test_reading1", {
      sign: "aries", focus: "person", cardName: "Nine of Pentacles",
      reversed: true, date: "2026-12-30"
    });
    await sleep(50);
    const disclosure = "Built from details saved on this device — Aries · " +
      "The person on my mind · card drawn Dec 30, 2026. Not you, or not now? " +
      "Change your details below and the masters re-read it.";
    assert.ok(page.app.innerHTML.includes(disclosure),
      "the saved-path reading carries the disclosure naming sign, focus and draw date");
    assert.ok(page.app.innerHTML.indexOf("Built from details saved on this device") <
      page.app.innerHTML.indexOf("Your personalized Council of Masters reading"),
      "the disclosure sits at the top of the reading");
    assert.ok(!page.app.innerHTML.includes("Your saved details were not on this device"),
      "the saved path does not borrow the fresh-device wording");
    assert.ok(page.formHost.innerHTML.includes("Change your details / re-personalize"),
      "the re-personalize affordance stays reachable under the disclosure");
  }
  /* Saved path, card but no draw date: the line renders, the date is
   * omitted rather than invented. */
  {
    const s = makeSandbox();
    const page = makeReadingPage(s);
    load(s, READING_SCRIPTS);
    s.FatePaid.saveOrderSnapshot("cs_test_reading1", {
      sign: "aries", focus: "person", cardName: "Nine of Pentacles",
      reversed: true
    });
    await sleep(50);
    assert.ok(page.app.innerHTML.includes(
      "Built from details saved on this device — Aries · The person on my mind."),
      "a dateless saved record still gets the disclosure");
    assert.ok(!page.app.innerHTML.includes("card drawn"),
      "no draw date is claimed when the record carries none");
  }
  /* Fresh device: the branch is unchanged — its own explanation, the
   * personalize form, and no saved-details disclosure. */
  {
    const s = makeSandbox();
    const page = makeReadingPage(s);
    load(s, READING_SCRIPTS);
    await sleep(50);
    assert.ok(page.app.innerHTML.includes(
      "Your saved details were not on this device; enter them and they read you, personalized."),
      "the fresh-device branch keeps its own explanation");
    assert.ok(!page.app.innerHTML.includes("Built from details saved on this device"),
      "no saved-details disclosure on a fresh device");
    assert.ok(page.formHost.innerHTML.includes("Personalize your reading"),
      "the fresh-device branch still offers the personalize form");
  }
  /* ---- Accounts save offer (ACCOUNTS-BUILD.md, Dec 31): after a
   * VERIFIED reading renders, #reading-account-host carries the save
   * offer — the sign-in form for a signed-out buyer, the one-tap save
   * for a signed-in member (the Worker's HttpOnly cookie session,
   * shared with circle.js; the panel boots on the side-effect-free
   * /account/auth/status check). An UNVERIFIED visit never sees it. ---- */
  function makeAccountPage(s, opts) {
    const app = { innerHTML: "" };
    const formHost = { innerHTML: "" };
    const acctHost = { innerHTML: "" };
    s.document = {
      readyState: "complete",
      addEventListener: () => {},
      createElement: (tag) => new FakeEl(tag),
      getElementById: (id) =>
        id === "reading-app" ? app :
        id === "reading-form-host" ? formHost :
        id === "reading-account-host" ? acctHost : null,
      querySelectorAll: () => []
    };
    s.addEventListener = () => {};
    s.location = { search: "?session_id=cs_test_reading1" };
    s.fetch = (url) => {
      const u = String(url);
      if (u.includes("fate-daily-verify")) {
        return Promise.resolve({ ok: true, status: 200, json: async () => ({ paid: true }) });
      }
      if (u.endsWith("/account/auth/status")) {
        return opts.signedIn
          ? Promise.resolve({ ok: true, status: 200, json: async () => ({ signed_in: true, member: { id: 1, handle: "ada_accounts" }, email: "ada@test.invalid" }) })
          : Promise.resolve({ ok: true, status: 200, json: async () => ({ signed_in: false }) });
      }
      return Promise.resolve({ ok: false, status: 404, json: async () => ({}) });
    };
    stubStorage(s);
    return { app, formHost, acctHost };
  }
  /* Signed-out buyer: the offer is the emailed-code sign-in. The
   * order's record rides as its session snapshot (the real checkout
   * sequence), seeded after load — the page verifies, then renders
   * the snapshot, and only a rendered reading carries the offer. */
  {
    const s = makeSandbox();
    const page = makeAccountPage(s, { signedIn: false });
    load(s, READING_SCRIPTS);
    s.FatePaid.saveOrderSnapshot("cs_test_reading1",
      { sign: "aries", focus: "person", cardName: "Nine of Pentacles", date: "2026-12-30" });
    await sleep(80);
    assert.ok(page.acctHost.innerHTML.includes("Keep this reading"),
      "a verified reading offers the account save");
    assert.ok(page.acctHost.innerHTML.includes("Email me a sign-in code"),
      "a signed-out buyer gets the emailed-code sign-in inline");
  }
  /* Signed-in member: the offer is the one-tap save. */
  {
    const s = makeSandbox();
    const page = makeAccountPage(s, { signedIn: true });
    load(s, READING_SCRIPTS);
    s.FatePaid.saveOrderSnapshot("cs_test_reading1",
      { sign: "aries", focus: "person", cardName: "Nine of Pentacles", date: "2026-12-30" });
    await sleep(80);
    assert.ok(page.acctHost.innerHTML.includes("Save this reading to your account"),
      "a signed-in member gets the one-tap save");
    assert.ok(page.acctHost.innerHTML.includes("ada_accounts"),
      "the panel names the signed-in member");
  }
  /* ---- Astra's retest at the REAL entry points (Dec 31, 2026,
   * 17:32 CST): the draft-identity build passed its save() cases,
   * but the actual click — save(gatherFromPage(), {checkout:true})
   * — still merged into a sealed same-visit order, and the reading
   * page read the global last draft instead of the link's own
   * order. This block walks the whole chain on ONE shared device
   * storage (one tab): checkout → swallowed-navigation retry →
   * fresh page loads for three more purchases → Stripe return →
   * the OLD link reopened → re-personalize. ---- */
  {
    const sharedLocal = {}, sharedSession = {};
    const installShared = (s) => {
      s.localStorage = {
        getItem: (k) => (k in sharedLocal ? sharedLocal[k] : null),
        setItem: (k, v) => { sharedLocal[k] = String(v); },
        removeItem: (k) => { delete sharedLocal[k]; }
      };
      s.sessionStorage = {
        getItem: (k) => (k in sharedSession ? sharedSession[k] : null),
        setItem: (k, v) => { sharedSession[k] = String(v); },
        removeItem: (k) => { delete sharedSession[k]; }
      };
    };
    const URLS = ["https://checkout.stripe.com/c/pay/cs_e2e_a",
      "https://checkout.stripe.com/c/pay/cs_e2e_b",
      "https://checkout.stripe.com/c/pay/cs_e2e_c",
      "https://checkout.stripe.com/c/pay/cs_e2e_d"];
    let fetchCalls = 0;
    const seqFetch = () => {
      const url = URLS[fetchCalls]; fetchCalls++;
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ url }) });
    };
    function makeIndexPage(els, search) {
      const s = makeSandbox();
      const docHandlers = {}, winHandlers = {};
      const host = new FakeEl("div");
      const btn = new FakeEl("button");
      btn.setAttribute("data-checkout-interest", "full-reading");
      btn.textContent = "Get the Council of Masters — $4.99";
      host.appendChild(btn);
      s.document = {
        readyState: "complete",
        addEventListener: (t, fn) => { (docHandlers[t] = docHandlers[t] || []).push(fn); },
        createElement: (tag) => new FakeEl(tag),
        getElementById: (id) => els[id] || null,
        querySelectorAll: (sel) => sel === "[data-checkout-interest]" ? [btn] : []
      };
      s.addEventListener = (t, fn) => { (winHandlers[t] = winHandlers[t] || []).push(fn); };
      s.location = { search: search || "", assign: () => {} };
      s.fetch = seqFetch;
      s.FATE_CHECKOUT_NAV_MS = 40;
      installShared(s);
      load(s, ["paid.js", "deck.js", "places.js", "astro.js", "forecast.js"]);
      return { s, btn, host,
        click: () => docHandlers.click.forEach((fn) =>
          fn({ target: btn, preventDefault: function () {} })) };
    }
    /* Order A: the chart form filled in full, a card genuinely
     * picked in Tarot Greats. The click seals it and binds its
     * snapshot to session A. */
    const pageA = makeIndexPage({
      "chart-date": fakeEl("1980-05-05"),
      "chart-time": fakeEl("14:30"),
      "tg-person": fakeEl("Old Person"),
      "tg-question": fakeEl("Old question?"),
      "tg-card": fakeEl("The Tower", { "data-touched": "1" }),
      "tg-orientation": fakeEl("reversed")
    }, "");
    pageA.click();
    await sleep(30);
    assert.strictEqual(fetchCalls, 1, "order A's tap creates its session");
    const P1 = pageA.s.FatePaid;
    const orderA = P1.load();
    assert.strictEqual(orderA.draftOrdered, true, "order A is sealed at checkout");
    assert.strictEqual(orderA.person, "Old Person");
    const snapA = P1.loadOrderSnapshot("cs_e2e_a");
    assert.ok(snapA, "checkout bound a snapshot to session A");
    assert.strictEqual(snapA.person, "Old Person");
    assert.strictEqual(snapA.cardName, "The Tower");
    /* The swallowed-navigation retry on the SAME page: the same
     * attempt resumed — same identity, no second session. */
    await sleep(150);
    pageA.click();
    await sleep(30);
    assert.strictEqual(fetchCalls, 1,
      "the retry re-offers session A — no second /checkout call");
    assert.strictEqual(P1.load().draftId, orderA.draftId,
      "the retry keeps order A's identity");
    /* Order B: a FRESH page load in the same tab (the earlier
     * attempt is spent), a sign-only gather against sealed A —
     * Astra's case (b) at the real click. */
    const pageB = makeIndexPage({}, "?sign=virgo");
    pageB.click();
    await sleep(30);
    assert.strictEqual(fetchCalls, 2,
      "(b) a direct sign-only checkout after a sealed order mints a NEW session");
    const orderB = pageB.s.FatePaid.load();
    assert.notStrictEqual(orderB.draftId, orderA.draftId,
      "(b) the sign-only order has its own identity");
    assert.strictEqual(orderB.sign, "virgo");
    assert.strictEqual(orderB.birthDate, "",
      "(b) order A's birth date does not carry over");
    assert.strictEqual(orderB.person, "", "(b) order A's person does not carry over");
    assert.strictEqual(orderB.question, "");
    assert.strictEqual(orderB.cardName, "", "(b) order A's card does not carry over");
    assert.strictEqual(orderB.yearAhead, false, "(b) order A's product flags do not carry over");
    assert.strictEqual(pageB.s.FatePaid.loadOrderSnapshot("cs_e2e_a").person,
      "Old Person", "order A's snapshot is untouched by order B");
    assert.strictEqual(pageB.s.FatePaid.loadOrderSnapshot("cs_e2e_b").sign, "virgo",
      "order B bound its own snapshot to session B");
    /* Order C: changed DOB with its own person/question/card —
     * Astra's case (a) at the real click. */
    const pageC = makeIndexPage({
      "chart-date": fakeEl("1992-03-03"),
      "tg-person": fakeEl("Person C"),
      "tg-question": fakeEl("Question C?"),
      "tg-card": fakeEl("The Tower", { "data-touched": "1" }),
      "tg-orientation": fakeEl("")
    }, "");
    pageC.click();
    await sleep(30);
    assert.strictEqual(fetchCalls, 3, "(a) the changed-DOB checkout mints a new session");
    const orderC = pageC.s.FatePaid.load();
    assert.notStrictEqual(orderC.draftId, orderA.draftId,
      "(a) the changed-DOB order does not reuse order A's identity");
    assert.notStrictEqual(orderC.draftId, orderB.draftId,
      "(a) nor order B's identity");
    assert.strictEqual(orderC.person, "Person C");
    assert.strictEqual(orderC.cardName, "The Tower");
    /* Order D: the SAME birth date as C, nothing else — Astra's
     * case (c) at the real click. */
    const pageD = makeIndexPage({ "chart-date": fakeEl("1992-03-03") }, "");
    pageD.click();
    await sleep(30);
    assert.strictEqual(fetchCalls, 4, "(c) the same-DOB checkout mints a new session");
    const orderD = pageD.s.FatePaid.load();
    assert.notStrictEqual(orderD.draftId, orderC.draftId,
      "(c) the same-DOB order has its own identity");
    assert.strictEqual(orderD.person, "", "(c) person C does not remain");
    assert.strictEqual(orderD.question, "", "(c) question C does not remain");
    assert.strictEqual(orderD.cardName, "", "(c) card C does not remain");
    /* The Stripe return for order A, reopened LAST — the device
     * draft now holds order D. The link must render A's order. */
    function makeReadingPage2(sessionId) {
      const s = makeSandbox();
      const app = { innerHTML: "", scrollIntoView: () => {} };
      const formHost = { innerHTML: "" };
      const formHandlers = {};
      const form = {
        addEventListener: (t, fn) => { (formHandlers[t] = formHandlers[t] || []).push(fn); }
      };
      const fields = {
        "rf-sign": fakeEl("leo"), "rf-focus": fakeEl("money"),
        "rf-question": fakeEl("New question?"), "rf-person": fakeEl(""),
        "rf-birth": fakeEl("1991-02-02"), "rf-time": fakeEl("")
      };
      s.document = {
        readyState: "complete",
        addEventListener: () => {},
        createElement: (tag) => new FakeEl(tag),
        getElementById: (id) =>
          id === "reading-app" ? app :
          id === "reading-form-host" ? formHost :
          id === "reading-form" ? form :
          (fields[id] || null),
        querySelectorAll: () => []
      };
      s.addEventListener = () => {};
      s.location = { search: "?session_id=" + sessionId };
      s.fetch = (url) => String(url).includes("fate-daily-verify")
        ? Promise.resolve({ ok: true, status: 200, json: async () => ({ paid: true }) })
        : Promise.resolve({ ok: true, status: 200, json: async () => ({ signed_in: false }) });
      installShared(s);
      load(s, READING_SCRIPTS);
      return { s, app, formHost, formHandlers };
    }
    const rA = makeReadingPage2("cs_e2e_a");
    await sleep(60);
    assert.ok(rA.app.innerHTML.includes("re: Old Person"),
      "the reopened old link renders ITS order (A), not the device's latest draft (D)");
    assert.ok(rA.app.innerHTML.includes("Built from details saved on this device"),
      "the snapshot path carries the saved-details disclosure");
    assert.ok(!rA.app.innerHTML.includes("Person C"),
      "none of the later orders' details leak into order A's reading");
    /* Re-personalizing from A's link edits A's snapshot only. */
    rA.formHandlers.submit.forEach((fn) => fn({ preventDefault: function () {} }));
    const snapA2 = rA.s.FatePaid.loadOrderSnapshot("cs_e2e_a");
    assert.strictEqual(snapA2.birthDate, "1991-02-02",
      "re-personalizing A's link updates A's snapshot");
    assert.strictEqual(snapA2.question, "New question?");
    assert.strictEqual(snapA2.cardName, "The Tower",
      "the order's card survives its re-personalization (changed DOB included)");
    const globalAfter = rA.s.FatePaid.load();
    assert.strictEqual(globalAfter.draftId, orderD.draftId,
      "the global draft is untouched by A's re-personalization");
    assert.strictEqual(globalAfter.birthDate, "1992-03-03");
    assert.ok(rA.app.innerHTML.includes("Your personalized Council of Masters reading"),
      "the reading re-renders from the form");
    /* A verified session with NO snapshot on this device: the
     * entry form — never the global last draft. */
    const rX = makeReadingPage2("cs_e2e_unknown");
    await sleep(60);
    assert.ok(rX.app.innerHTML.includes("Your saved details were not on this device"),
      "a verified session with no snapshot gets the entry form, not the global draft");
    assert.ok(!rX.app.innerHTML.includes("Your personalized Council of Masters reading"),
      "no reading is rendered from the global last draft");
  }
  /* ---- One login carries memory through the app (Mosaic, Dec 31,
   * 2026, 19:34 CST): reading.html loads session.js before paid.js.
   * A signed-in member's verified reading prefills its personalize
   * form from the ACCOUNT — labeled, the order's own values winning
   * — and saves itself to the account; a "Myself" reading fills an
   * UNSET profile, and nothing else ever writes to the profile. ---- */
  const SESSION_READING_SCRIPTS = ["deck.js", "places.js", "astro.js", "greats.js",
    "tarot-greats.js", "forecast.js", "journal.js", "session.js", "paid.js"];
  function makeSessionPage(s, opts) {
    const app = { innerHTML: "" };
    const formHost = { innerHTML: "" };
    const acctHost = { innerHTML: "" };
    const calls = [];
    s.document = {
      readyState: "complete",
      addEventListener: () => {},
      createElement: (tag) => new FakeEl(tag),
      getElementById: (id) =>
        id === "reading-app" ? app :
        id === "reading-form-host" ? formHost :
        id === "reading-account-host" ? acctHost : null,
      querySelectorAll: () => []
    };
    s.addEventListener = () => {};
    s.location = { search: "?session_id=cs_test_reading1" };
    s.fetch = (url, o) => {
      const u = String(url);
      let body = null;
      try { body = o && o.body ? JSON.parse(o.body) : null; } catch (e) {}
      calls.push({ url: u, method: (o && o.method) || "GET", body });
      if (u.includes("fate-daily-verify")) {
        return Promise.resolve({ ok: true, status: 200, json: async () => ({ paid: true }) });
      }
      if (u.endsWith("/account/auth/status")) {
        return Promise.resolve({ ok: true, status: 200, json: async () => ({
          signed_in: true, member: { id: 7, handle: "ada_session" },
          email: "ada@test.invalid", profile: opts.profile }) });
      }
      if (u.endsWith("/account/readings")) {
        return Promise.resolve({ ok: true, status: 200,
          json: async () => (opts.saveResult || { saved: true }) });
      }
      if (u.endsWith("/account/profile")) {
        return Promise.resolve({ ok: true, status: 200,
          json: async () => ({ updated: true, profile: opts.profile }) });
      }
      return Promise.resolve({ ok: false, status: 404, json: async () => ({}) });
    };
    stubStorage(s);
    return { app, formHost, acctHost, calls };
  }
  const FULL_PROFILE = { dob: "1990-06-15", birth_time: "08:30",
    birth_place: "Fargo, ND", age_status: "adult" };
  const UNSET_PROFILE = { dob: null, birth_time: null, birth_place: null,
    age_status: "adult" };
  const hasCall = (page, suffix, method) =>
    page.calls.some((c) => c.url.endsWith(suffix) && (!method || c.method === method));
  /* Prefill, visibly + the reading saves itself. The order's own
   * record carries sign and birth date; the account fills only the
   * birth time and birthplace the order lacks, under a note. */
  {
    const s = makeSandbox();
    const page = makeSessionPage(s, { profile: FULL_PROFILE });
    load(s, SESSION_READING_SCRIPTS);
    s.FatePaid.saveOrderSnapshot("cs_test_reading1",
      { sign: "aries", focus: "person", cardName: "Nine of Pentacles",
        date: "2026-12-30", birthDate: "1990-06-15" });
    await sleep(500);
    assert.ok(page.formHost.innerHTML.includes('id="rf-profile-note"'),
      "the personalize form names the account prefill");
    assert.ok(page.formHost.innerHTML.includes("From your account: birth time, birthplace"),
      "the note lists exactly what the account filled — the order's own values won the rest");
    assert.ok(page.formHost.innerHTML.includes('value="08:30"'),
      "the profile's birth time sits in the form, editable");
    const fargoIdx = s.FatePlaces.indexOfName("Fargo, ND");
    assert.ok(page.formHost.innerHTML.includes(
      '<option value="' + fargoIdx + '" selected>Fargo, ND</option>'),
      "the profile's birthplace is the selected place");
    assert.ok(hasCall(page, "/account/readings", "POST"),
      "the signed-in reading saved itself — no tap asked");
    const saveCall = page.calls.find((c) => c.url.endsWith("/account/readings"));
    assert.strictEqual(saveCall.body.session_id, "cs_test_reading1",
      "the auto-save carries this order's own session");
    assert.ok(page.acctHost.innerHTML.includes("Saved to your account"),
      "the panel says plainly that the reading is saved");
    assert.ok(page.acctHost.innerHTML.includes("delete it there any time"),
      "the panel says where it lives and that it can be deleted there");
    assert.ok(!hasCall(page, "/account/profile", "POST"),
      "a reading about another person never writes to the profile");
  }
  /* Signed in, nothing saved for this order on this device: the
   * form starts from the member's account, named as such. */
  {
    const s = makeSandbox();
    const page = makeSessionPage(s, { profile: FULL_PROFILE });
    load(s, SESSION_READING_SCRIPTS);
    await sleep(500);
    assert.ok(page.app.innerHTML.includes("Signed in as ada_session"),
      "the signed-in fresh branch names the member");
    assert.ok(page.app.innerHTML.includes("came from your account"),
      "the signed-in fresh branch says where the form's details came from");
    assert.ok(page.formHost.innerHTML.includes('value="1990-06-15"'),
      "the form starts from the account's birthday");
    assert.ok(!page.app.innerHTML.includes("Your saved details were not on this device"),
      "no fresh-device wording is shown to a signed-in member");
  }
  /* A failed automatic save falls back to the manual button —
   * never a silent loss, never a false 'saved'. */
  {
    const s = makeSandbox();
    const page = makeSessionPage(s, { profile: FULL_PROFILE, saveResult: { error: "not stored" } });
    load(s, SESSION_READING_SCRIPTS);
    s.FatePaid.saveOrderSnapshot("cs_test_reading1",
      { sign: "aries", focus: "person", cardName: "Nine of Pentacles",
        date: "2026-12-30", birthDate: "1990-06-15" });
    await sleep(500);
    assert.ok(page.acctHost.innerHTML.includes('id="acct-save"'),
      "a failed auto-save offers the manual save button");
    assert.ok(page.acctHost.innerHTML.includes("Save this reading to your account"),
      "the manual save is offered by its name");
    assert.ok(!page.acctHost.innerHTML.includes("Saved to your account — find it"),
      "a failed save is never dressed as a saved reading");
  }
  /* A "Myself" reading fills an UNSET profile — and only that. */
  {
    const s = makeSandbox();
    const page = makeSessionPage(s, { profile: UNSET_PROFILE });
    load(s, SESSION_READING_SCRIPTS);
    s.FatePaid.saveOrderSnapshot("cs_test_reading1",
      { sign: "aries", focus: "self", cardName: "The Fool",
        date: "2026-12-30", birthDate: "1990-06-15",
        birthTime: "08:30", placeName: "Fargo, ND" });
    await sleep(500);
    const wb = page.calls.find((c) => c.url.endsWith("/account/profile") && c.method === "POST");
    assert.ok(wb, "a Myself reading writes its birth details to the unset profile");
    assert.strictEqual(wb.body.dob, "1990-06-15", "the write-back carries the birthday");
    assert.strictEqual(wb.body.birth_place, "Fargo, ND", "the write-back carries the birthplace");
  }
  {
    const s = makeSandbox();
    const page = makeSessionPage(s, { profile: FULL_PROFILE });
    load(s, SESSION_READING_SCRIPTS);
    s.FatePaid.saveOrderSnapshot("cs_test_reading1",
      { sign: "aries", focus: "self", cardName: "The Fool",
        date: "2026-12-30", birthDate: "1990-06-15" });
    await sleep(500);
    assert.ok(!hasCall(page, "/account/profile", "POST"),
      "a set birthday is never rewritten by a reading — the lock holds");
  }
  console.log("browser-wiring.test.js OK");
})().catch(e=>{console.error(e);process.exit(1)});
