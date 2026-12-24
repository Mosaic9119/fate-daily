/* Fate Daily — paid Council of Masters reading delivery, payment-verified.
 * Checkout buttons POST to the fate-daily-verify Cloudflare Worker, which
 * creates a Stripe Checkout Session; the browser redirects to Stripe.
 * Before leaving, the visitor's sign/question/person/birth details are
 * saved to localStorage on THIS device (never sent to a server).
 * Stripe's success redirect lands on reading.html?session_id=..., which
 * asks the Worker to verify with Stripe that the session is paid ($4.99,
 * product metadata match) BEFORE generating anything. Direct visits with
 * no/invalid/unpaid session are refused. If the Worker checkout fails we
 * show an honest error — we never silently fall back to the old ungated
 * Payment Link (documented in PAYMENT-VERIFICATION.md, not promoted).
 * Masters are modern interpretations in each tradition, not quotations.
 * Comparisons of interpretations / doctrine differences — no debate/vote.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.FatePaid = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var KEY = "fate-daily:pending-reading:v1";
  var WORKER_URL = "https://fate-daily-verify.fatedailyapp.workers.dev";
  var CHECKOUT_ENDPOINT = WORKER_URL + "/checkout";
  var VERIFY_ENDPOINT = WORKER_URL + "/verify";
  var SUCCESS_URL = "https://fatedaily.app/reading.html";
  var SIGNS = ["aries","taurus","gemini","cancer","leo","virgo","libra",
    "scorpio","sagittarius","capricorn","aquarius","pisces"];
  var SIGN_META = {
    aries:{name:"Aries",element:"Fire",ruler:"Mars",gift:"starting before permission arrives",shadow:"starting the fight instead of the work"},
    taurus:{name:"Taurus",element:"Earth",ruler:"Venus",gift:"loyalty that outlasts weather",shadow:"calling a rut a foundation"},
    gemini:{name:"Gemini",element:"Air",ruler:"Mercury",gift:"seeing both sides at speed",shadow:"keeping every door open and walking through none"},
    cancer:{name:"Cancer",element:"Water",ruler:"the Moon",gift:"remembering what everyone else needed",shadow:"guarding the shell long after the danger passed"},
    leo:{name:"Leo",element:"Fire",ruler:"the Sun",gift:"warmth people can actually feel",shadow:"auditioning for a room that already chose you"},
    virgo:{name:"Virgo",element:"Earth",ruler:"Mercury",gift:"making broken things work",shadow:"editing yourself out of your own life"},
    libra:{name:"Libra",element:"Air",ruler:"Venus",gift:"making peace that holds",shadow:"keeping the peace by swallowing the truth"},
    scorpio:{name:"Scorpio",element:"Water",ruler:"Mars",gift:"going all the way in",shadow:"testing people, then resenting the exam"},
    sagittarius:{name:"Sagittarius",element:"Fire",ruler:"Jupiter",gift:"telling the truth with a grin",shadow:"running toward something and away from something, same speed"},
    capricorn:{name:"Capricorn",element:"Earth",ruler:"Saturn",gift:"building what lasts",shadow:"calling fear patience because it has a planner"},
    aquarius:{name:"Aquarius",element:"Air",ruler:"Saturn",gift:"seeing the future early",shadow:"being different instead of being finished"},
    pisces:{name:"Pisces",element:"Water",ruler:"Jupiter",gift:"feeling the room before a word is said",shadow:"intuition on loud, follow-through on mute"}
  };
  var FOCUS_LABEL = {person:"The person on my mind",love:"Love",money:"Money",
    career:"Career",self:"Myself"};

  function clean(v, max) {
    if (v == null) return "";
    return String(v).trim().slice(0, max || 300);
  }
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : null; }

  /* Normalize anything the funnel/forms hand us into one saved shape. */
  function normalize(input) {
    input = input || {};
    var sign = clean(input.sign, 20).toLowerCase();
    if (SIGNS.indexOf(sign) < 0) sign = "";
    var focus = clean(input.focus, 20).toLowerCase();
    if (!FOCUS_LABEL[focus]) focus = focus ? "" : "";
    var birthDate = clean(input.birthDate, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) birthDate = "";
    var birthTime = clean(input.birthTime, 5);
    if (!/^\d{2}:\d{2}$/.test(birthTime)) birthTime = "";
    return {
      v: 1,
      savedAt: input.savedAt || new Date().toISOString(),
      sign: sign,
      focus: focus,
      focusLabel: clean(input.focusLabel, 80) || FOCUS_LABEL[focus] || "",
      question: clean(input.question, 300),
      person: clean(input.person, 80),
      otherSign: SIGNS.indexOf(clean(input.otherSign,20).toLowerCase()) >= 0
        ? clean(input.otherSign,20).toLowerCase() : "",
      cardName: clean(input.cardName, 60),
      reversed: !!input.reversed,
      birthDate: birthDate,
      birthTime: birthTime,
      timeKnown: !!input.timeKnown && !!birthTime,
      lat: num(input.lat), lon: num(input.lon),
      offsetHours: num(input.offsetHours),
      date: /^\d{4}-\d{2}-\d{2}$/.test(clean(input.date,10)) ? clean(input.date,10) : ""
    };
  }
  function hasData(d) {
    return !!(d && (d.sign || d.birthDate || d.question || d.person || d.cardName));
  }
  function merge(base, extra) {
    var a = normalize(base || {}), b = normalize(extra || {}), out = {};
    Object.keys(b).forEach(function (k) {
      out[k] = (b[k] !== "" && b[k] != null && b[k] !== false) ? b[k] : a[k];
    });
    out.savedAt = new Date().toISOString();
    return normalize(out);
  }

  function storage() {
    try { return typeof localStorage !== "undefined" ? localStorage : null; }
    catch (e) { return null; }
  }
  function save(input) {
    var s = storage(); if (!s) return null;
    var data = merge(load() || {}, input || {});
    if (!hasData(data)) return null;
    try { s.setItem(KEY, JSON.stringify(data)); } catch (e) { return null; }
    return data;
  }
  function load() {
    var s = storage(); if (!s) return null;
    try {
      var raw = s.getItem(KEY);
      if (!raw) return null;
      var d = normalize(JSON.parse(raw));
      return hasData(d) ? d : null;
    } catch (e) { return null; }
  }

  /* Sign-based six masters, personalized to sign + question/person.
     Used when no birth date was given; chart-based readings (real computed
     placements via FateGreats) replace these when a birth date exists. */
  function signMasters(d) {
    var m = SIGN_META[d.sign] || SIGN_META.capricorn;
    var who = d.person ? d.person : "you";
    var q = d.question || (d.focusLabel ? d.focusLabel.toLowerCase() : "your question");
    var other = d.otherSign ? SIGN_META[d.otherSign] : null;
    var pair = other ? " against " + other.name + " (" + other.element + ", ruled by " + other.ruler + ")" : "";
    return [
      { name:"Ptolemy", work:"Tetrabiblos, 2nd century",
        method:"Natural causes: temperament, element, benefic and malefic condition",
        reading:"Ptolemy reads " + m.name + pair + " by nature first. An " + m.element +
          " sign ruled by " + m.ruler + " does not change its temperament because the week is hard: your gift is " +
          m.gift + ", and on " + q + " that gift is the instrument, not the obstacle. Where the matter resists, he would look for excess of the element — " +
          m.shadow + " — and counsel measure before force. For " + who + ", the natural reading is steady: work with the temperament you were given, correct its excess, and the outcome follows the cause." },
      { name:"Vettius Valens", work:"Anthologies, 2nd century",
        method:"Fate and lived cases: lot, profection, time-lords",
        reading:"Valens asks what the year has allotted, not what you wish it had. For " + m.name +
          " on " + q + ", he would weigh the lot before the longing: some doors are timed, and knocking early only bruises the hand. His cases teach the same lesson — " +
          m.gift + " pays out on the lot's schedule. If " + who + " feels delayed, Valens reads delay as allotment, not refusal, and tells you to keep accounts of what actually arrives rather than what was promised." },
      { name:"Dorotheus of Sidon", work:"Verse manual, 1st century",
        method:"Houses and elections: choosing the right moment to begin",
        reading:"Dorotheus turns " + q + " into an election: not whether, but when and how you begin. For " + m.name +
          ", ruled by " + m.ruler + ", he would choose a beginning that flatters the ruler and the " + m.element +
          " triplicity, and avoid starting in anger or haste — " + m.shadow + " is exactly the false start his verses warn against. Elect the hour, state the aim plainly to " + who +
          ", and a well-chosen beginning carries half the matter by itself." },
      { name:"Manilius", work:"Astronomica, 1st century",
        method:"The woven cosmos: signs as fates in an ordered whole",
        reading:"Manilius sees " + m.name + " as one thread in a woven sky" + pair +
          ". On " + q + " he would not isolate your thread: pull here and " + who +
          " moves there. Your pattern in the weave is " + m.gift + "; the knot in it is " + m.shadow +
          ". His counsel is patience with a craftsman's eye — find where your thread actually crosses the other life, tend that crossing, and stop pulling at ends that were never tied to you." },
      { name:"Abu Ma'shar", work:"Great Introduction, 9th century",
        method:"Cycles and conjunctions: the long rhythm behind a day",
        reading:"Abu Ma'shar places " + q + " inside cycles longer than your mood. " + m.name +
          ", ruled by " + m.ruler + ", is in a turning whose scale you cannot feel from inside one week. He would ask whether this is a gathering period or a spending one for " + who +
          ", and judge today's setback by the period, not the day. " + m.gift +
          " compounds across a cycle; " + m.shadow + " is how a good cycle gets wasted. Small deeds, honestly repeated, are his arithmetic." },
      { name:"William Lilly", work:"Christian Astrology, 1647",
        method:"Horary judgment: significators and a direct answer",
        reading:"Lilly judges the question as asked: " + q + ". You are signified by " + m.ruler +
          ", ruler of " + m.name + (other ? ", and " + who + " by " + other.ruler + ", ruler of " + other.name : "") +
          ". His judgment is practical — if the significators apply to each other, proceed and put it in writing; if they separate, do not chase what is leaving. Either way he forbids the middle swamp of " +
          m.shadow + ". Ask once, clearly, then act on the answer you actually received." }
    ];
  }

  var DOCTRINE_MAP = [
    ["Ptolemy","nature and temperament","what is given in you"],
    ["Vettius Valens","lot and timing","when the year hands it over"],
    ["Dorotheus of Sidon","election","the moment you choose to begin"],
    ["Manilius","the woven cosmos","how your thread crosses others"],
    ["Abu Ma'shar","great cycles","the long period behind the day"],
    ["William Lilly","horary judgment","a direct answer, then action"],
    ["Modern doctrine","pattern and attachment","what can be named and changed"]
  ];

  function modernReading(d) {
    var m = SIGN_META[d.sign] || SIGN_META.capricorn;
    var q = d.question || (d.focusLabel ? d.focusLabel.toLowerCase() : "your question");
    return "Modern doctrine reads the same " + m.name + " pattern as learned, not allotted. On " + q +
      ", the repeating move is " + m.shadow + " — and a pattern you can name is a pattern you can interrupt. " +
      "Your strength, " + m.gift + ", works best when it is chosen on purpose instead of run on autopilot. " +
      "Where the old masters counsel timing and endurance, the modern interpretation counsels one honest, observable change this week, then judging by what actually happens next.";
  }

  /* Build the full personalized reading. deps: {Astro, Greats, Tarot, deck}
     Chart-based six masters when birthDate present; sign-based otherwise.
     Tarot: saved card, else deterministic pull for person+date. */
  function buildReading(input, deps) {
    deps = deps || {};
    var d = normalize(input || {});
    var today = d.date || new Date().toISOString().slice(0, 10);
    var basis = "sign", chart = null, masters = null, consensus = null;
    if (d.birthDate && deps.Astro && deps.Greats) {
      var p = d.birthDate.split("-").map(Number);
      var hm = d.birthTime ? d.birthTime.split(":").map(Number) : [12, 0];
      var off = d.offsetHours != null ? d.offsetHours : 0;
      var birthUtc = new Date(Date.UTC(p[0], p[1] - 1, p[2], hm[0], hm[1]) - off * 3600000);
      chart = deps.Astro.natalChart(birthUtc,
        d.lat != null ? d.lat : 0, d.lon != null ? d.lon : 0, d.timeKnown);
      var sun = chart.planets.filter(function (x) { return x.name === "Sun"; })[0];
      if (sun && !d.sign) d.sign = sun.sign.toLowerCase();
      var cardForGreats = d.cardName || null;
      var g = deps.Greats.interpret(chart, birthUtc, today, cardForGreats);
      masters = g.masters; consensus = g.consensus; basis = "chart";
      chart = { planets: chart.planets, ascendant: chart.ascendant,
        midheaven: chart.midheaven, sect: g.sect, lot: g.lot,
        profection: g.profection, moonPhase: g.moonPhase };
    }
    if (!masters) {
      if (!d.sign) d.sign = "capricorn";
      masters = signMasters(d);
    }
    var tarot = null;
    if (deps.Tarot) {
      var cardName = d.cardName, reversed = d.reversed;
      if (!cardName && deps.deck && deps.deck.length && deps.Tarot.pull) {
        var pulled = deps.Tarot.pull(deps.deck, today,
          (d.person || "") + "|" + (d.question || d.focus || d.sign));
        cardName = pulled.card.name; reversed = pulled.reversed;
      }
      if (cardName) {
        try {
          tarot = deps.Tarot.interpret(cardName, {
            reversed: reversed,
            question: d.question || d.focusLabel || "",
            person: d.person || (d.sign ? SIGN_META[d.sign].name : ""),
            dayISO: today
          });
        } catch (e) { tarot = null; }
      }
    }
    return {
      data: d, date: today, basis: basis, chart: chart,
      signName: d.sign ? SIGN_META[d.sign].name : "",
      masters: masters, consensus: consensus,
      modern: modernReading(d),
      doctrineMap: DOCTRINE_MAP, tarot: tarot
    };
  }

  /* ---- Worker checkout + verification (fetch injectable for tests) ---- */
  function sessionIdFromSearch(search) {
    try {
      var id = new URLSearchParams(search || "").get("session_id") || "";
      return /^cs_[A-Za-z0-9_]+$/.test(id) ? id : "";
    } catch (e) { return ""; }
  }
  function startCheckout(fetchImpl) {
    var f = fetchImpl || (typeof fetch !== "undefined" ? fetch : null);
    if (!f) return Promise.reject(new Error("fetch unavailable"));
    /* No body/headers: a CORS-simple POST, no preflight needed. */
    return f(CHECKOUT_ENDPOINT, { method: "POST" }).then(function (res) {
      if (!res.ok) throw new Error("checkout " + res.status);
      return res.json();
    }).then(function (data) {
      if (!data || !/^https:\/\/checkout\.stripe\.com\//.test(data.url || "")) {
        throw new Error("checkout returned no Stripe URL");
      }
      return data.url;
    });
  }
  /* Resolves true only on Worker {paid:true}; false on unpaid/invalid;
   * rejects on network/Worker failure so the page can say "could not
   * verify" instead of falsely claiming unpaid. */
  function verifySession(sessionId, fetchImpl) {
    if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId || "")) return Promise.resolve(false);
    var f = fetchImpl || (typeof fetch !== "undefined" ? fetch : null);
    if (!f) return Promise.reject(new Error("fetch unavailable"));
    return f(VERIFY_ENDPOINT + "?session_id=" + encodeURIComponent(sessionId))
      .then(function (res) {
        if (res.status === 400) return false;
        if (!res.ok) throw new Error("verify " + res.status);
        return res.json();
      }).then(function (data) { return !!(data && data.paid === true); });
  }

  /* ---- Browser wiring (index + reading page) ---- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c];
    });
  }
  function val(id) {
    var el = typeof document !== "undefined" && document.getElementById(id);
    return el ? el.value : "";
  }
  /* Gather whatever personalization is on the page right now. */
  function gatherFromPage() {
    var out = {};
    try {
      var params = new URLSearchParams(window.location.search);
      if (params.get("sign")) out.sign = params.get("sign");
      if (params.get("focus")) out.focus = params.get("focus");
      if (params.get("from")) out.otherSign = params.get("from");
    } catch (e) {}
    out.birthDate = val("greats-date") || val("chart-date") ||
      val("verdict-birth-date") || val("quiz-date") || val("cmp-a-date") || "";
    out.birthTime = val("greats-time") || val("chart-time") || "";
    var unk = document.getElementById("greats-unknown") ||
      document.getElementById("chart-unknown-time");
    out.timeKnown = !!out.birthTime && !(unk && unk.checked);
    out.lat = val("greats-lat") || val("chart-lat") || "";
    out.lon = val("greats-lon") || val("chart-lon") || "";
    out.offsetHours = val("greats-offset") || val("chart-offset") || "";
    out.person = val("tg-person") || val("greats-name") || val("cmp-b-name") || "";
    out.question = val("tg-question") || "";
    var tgCard = val("tg-card");
    if (tgCard) out.cardName = tgCard;
    var orient = val("tg-orientation");
    if (orient) out.reversed = /rev/i.test(orient);
    return out;
  }
  function trackStage(name) {
    try {
      if (typeof window !== "undefined" && window.FateAnalytics) {
        window.FateAnalytics.event(name);
      }
    } catch (e) { /* analytics never blocks checkout */ }
  }
  function checkoutStatus(el, msg) {
    var host = el.parentNode;
    var note = host && host.querySelector("[data-checkout-status]");
    if (!note && host) {
      note = document.createElement("p");
      note.className = "tiny";
      note.setAttribute("data-checkout-status", "");
      note.setAttribute("aria-live", "polite");
      host.appendChild(note);
    }
    if (note) note.textContent = msg;
  }
  function initCheckout() {
    if (typeof document === "undefined") return;
    document.addEventListener("click", function (ev) {
      var el = ev.target && ev.target.closest &&
        ev.target.closest("[data-checkout-interest]");
      if (!el || el.disabled || el.getAttribute("aria-busy") === "true") return;
      ev.preventDefault();
      /* Save BEFORE leaving for Stripe, so reading.html can personalize. */
      save(gatherFromPage());
      trackStage("paid_offer_click");
      trackStage("checkout_start");
      var label = el.textContent;
      el.disabled = true;
      el.setAttribute("aria-busy", "true");
      el.textContent = "Opening secure checkout\u2026";
      checkoutStatus(el, "");
      startCheckout().then(function (url) {
        window.location.assign(url);
      }).catch(function () {
        el.disabled = false;
        el.removeAttribute("aria-busy");
        el.textContent = label;
        checkoutStatus(el, "Checkout could not open just now \u2014 you have not been charged. " +
          "Please try again in a moment, or email fatedailyapp@gmail.com and we will help.");
      });
    }, true);
  }

  function masterHtml(m) {
    return '<article class="verdict-side"><p class="verdict-label">' + esc(m.name) +
      '</p><p class="verdict-tradition">' + esc(m.work || "") + '</p>' +
      (m.method ? '<p class="verdict-doctrine">' + esc(m.method) + '</p>' : "") +
      '<p class="verdict-body">' + esc(m.reading) + '</p>' +
      (m.keyFactors ? '<p class="verdict-method"><span>Key factors</span> ' +
        esc(m.keyFactors.join(" · ")) + '</p>' : "") + '</article>';
  }
  function renderReading(el, r) {
    var d = r.data;
    var subject = [r.signName, d.focusLabel, d.person ? "re: " + d.person : ""]
      .filter(Boolean).join(" · ");
    var html = '<p class="eyebrow">Your personalized Council of Masters reading' +
      (subject ? " · " + esc(subject) : "") + '</p>' +
      '<h2 class="verdict-headline">Six ancient masters read ' +
      esc(d.question || d.focusLabel || "your question") + ', compared.</h2>' +
      '<p class="muted">' + (r.basis === "chart"
        ? "Computed from your birth chart in your browser, with today\'s transits. "
        : "Personalized to your sign and question. Add a birth date below and the six masters re-read it from your computed chart. ") +
      'Modern interpretations in each tradition — not quotations. Stripe emails your receipt; this reading lives here, instantly, no waiting on email.</p>';
    if (r.chart) {
      html += '<div class="doctrine-box"><p class="verdict-label">Your computed chart</p><p class="muted">' +
        r.chart.planets.map(function (p) {
          return esc(p.name) + " " + esc(p.formatted) + (p.house ? " (house " + p.house + ")" : "");
        }).join(" · ") +
        (r.chart.ascendant ? " · Ascendant " + esc(r.chart.ascendant.formatted) : " · Ascendant withheld (birth time unknown)") +
        '</p></div>';
    }
    html += '<div class="verdict-pair">' + r.masters.map(masterHtml).join("") + '</div>';
    if (r.consensus && r.consensus.summary) {
      html += '<div class="doctrine-box"><p class="verdict-label">Where they agree, where they differ</p>' +
        '<p class="muted">' + esc(r.consensus.summary) + '</p></div>';
    }
    html += '<div class="doctrine-box"><p class="verdict-label">Modern doctrine, compared</p>' +
      '<p class="muted">' + esc(r.modern) + '</p></div>';
    html += '<div class="doctrine-box"><p class="verdict-label">Why the interpretations differ — doctrine map</p>' +
      r.doctrineMap.map(function (row) {
        return '<p class="muted"><strong>' + esc(row[0]) + '</strong> reads by ' +
          esc(row[1]) + ' — ' + esc(row[2]) + '.</p>';
      }).join("") + '</div>';
    if (r.tarot) {
      html += '<h2 class="verdict-headline">Eight tarot masters read ' +
        esc(r.tarot.card.name) + (r.tarot.card.reversed ? " reversed" : "") + ', compared.</h2>' +
        '<p class="muted">' + esc(r.tarot.consensus.summary) + '</p>' +
        '<div class="verdict-pair">' + r.tarot.masters.map(masterHtml).join("") + '</div>';
    }
    html += '<p class="tiny">Keep this page bookmarked, link private — it re-verifies your payment, then regenerates here from the details saved on this device. ' +
      'Questions or a duplicate charge: <a href="mailto:fatedailyapp@gmail.com">fatedailyapp@gmail.com</a>. ' +
      'For entertainment only.</p>';
    el.innerHTML = html;
  }

  function formHtml(d) {
    d = d || {};
    var signOpts = '<option value="">Pick your sign</option>' + SIGNS.map(function (s) {
      return '<option value="' + s + '"' + (d.sign === s ? " selected" : "") + '>' +
        SIGN_META[s].name + '</option>';
    }).join("");
    var focusOpts = Object.keys(FOCUS_LABEL).map(function (f) {
      return '<option value="' + f + '"' + (d.focus === f ? " selected" : "") + '>' +
        FOCUS_LABEL[f] + '</option>';
    }).join("");
    return '<form id="reading-form" class="waitlist-box">' +
      '<h3>Personalize your reading</h3>' +
      '<p class="muted">Your details are calculated in your browser and saved only on this device — never sent to a server.</p>' +
      '<label>Your sign <select id="rf-sign">' + signOpts + '</select></label>' +
      '<label>What is this about? <select id="rf-focus">' + focusOpts + '</select></label>' +
      '<label>Your question (optional) <input id="rf-question" type="text" maxlength="300" value="' + esc(d.question || "") + '" placeholder="e.g. Will they come back?"></label>' +
      '<label>Person on your mind (optional) <input id="rf-person" type="text" maxlength="80" value="' + esc(d.person || "") + '"></label>' +
      '<label>Birth date (optional, for your computed chart) <input id="rf-birth" type="date" value="' + esc(d.birthDate || "") + '"></label>' +
      '<label>Birth time (optional) <input id="rf-time" type="time" value="' + esc(d.birthTime || "") + '"></label>' +
      '<p><button type="submit" class="btn btn-gold">Generate my personalized reading</button></p>' +
      '<p class="tiny" id="rf-note" aria-live="polite"></p></form>';
  }

  function refusedHtml(reason) {
    return '<p class="eyebrow">Council of Masters reading</p>' +
      '<h2 class="verdict-headline">This reading needs a verified payment.</h2>' +
      '<p class="muted">' + esc(reason) + '</p>' +
      '<p><a class="btn btn-gold" href="index.html#verdict">Start the free comparison</a> ' +
      '<a class="btn btn-ghost" href="index.html#pricing">Get the Council of Masters \u2014 $4.99</a></p>' +
      '<p class="tiny">Already paid? Open the reading link from your Stripe success page, ' +
      'or email <a href="mailto:fatedailyapp@gmail.com">fatedailyapp@gmail.com</a> with your receipt and we will help. ' +
      'Keep your reading link private \u2014 it is your key to this page.</p>';
  }
  function initReadingPage() {
    if (typeof document === "undefined") return;
    var el = document.getElementById("reading-app");
    if (!el) return;
    var deps = {
      Astro: typeof FateAstro !== "undefined" ? FateAstro : null,
      Greats: typeof FateGreats !== "undefined" ? FateGreats : null,
      Tarot: typeof FateTarotGreats !== "undefined" ? FateTarotGreats : null,
      deck: typeof TAROT_DECK !== "undefined" ? TAROT_DECK : []
    };
    var formHost = document.getElementById("reading-form-host");
    function show(data) {
      renderReading(el, buildReading(data, deps));
      if (formHost) formHost.innerHTML =
        '<details class="verdict-depth"><summary>Change your details / re-personalize</summary>' +
        formHtml(normalize(data)) + '</details>';
      bindForm();
    }
    function bindForm() {
      var form = document.getElementById("reading-form");
      if (!form) return;
      form.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var data = save({
          sign: val("rf-sign"), focus: val("rf-focus"),
          question: val("rf-question"), person: val("rf-person"),
          birthDate: val("rf-birth"), birthTime: val("rf-time"),
          timeKnown: !!val("rf-time")
        });
        if (!data || (!data.sign && !data.birthDate)) {
          var note = document.getElementById("rf-note");
          if (note) note.textContent = "Pick your sign or add a birth date first.";
          return;
        }
        show(data);
        el.scrollIntoView({ behavior: "smooth" });
      });
    }
    function refuse(reason) {
      el.innerHTML = refusedHtml(reason);
      if (formHost) formHost.innerHTML = "";
    }
    var sessionId = sessionIdFromSearch(window.location.search);
    if (!sessionId) {
      refuse("No payment session was found in this link, so nothing has been generated. " +
        "The free comparison is open to everyone; the full dossier opens after the $4.99 checkout.");
      return;
    }
    el.innerHTML = '<p class="eyebrow">Council of Masters reading</p>' +
      '<h2 class="verdict-headline">Verifying your payment with Stripe\u2026</h2>' +
      '<p class="muted">One moment \u2014 your reading generates here as soon as payment is confirmed.</p>';
    verifySession(sessionId).then(function (paid) {
      if (!paid) {
        refuse("Stripe does not show a completed $4.99 payment for this session, so the reading has not been generated.");
        return;
      }
      trackStage("purchase_success");
      var saved = load();
      if (saved && (saved.sign || saved.birthDate)) {
        show(saved);
      } else {
        el.innerHTML = '<p class="eyebrow">Payment verified</p>' +
          '<h2 class="verdict-headline">Interpretations according to the greats.</h2>' +
          '<p class="muted">Ptolemy, Vettius Valens, Dorotheus of Sidon, Manilius, Abu Ma\'shar, William Lilly \u2014 ' +
          'and the tarot greats Etteilla, \u00c9liphas L\u00e9vi, Papus, A. E. Waite, Pamela Colman Smith, Crowley &amp; Harris, ' +
          'Jodorowsky, Rachel Pollack. Your saved details were not on this device; enter them and they read you, personalized.</p>';
        if (formHost) formHost.innerHTML = formHtml(saved || {});
        bindForm();
      }
    }).catch(function () {
      refuse("We could not reach the payment check just now, so we cannot confirm this session yet. " +
        "You have not lost a paid reading \u2014 reload this page in a moment to verify again.");
    });
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", function () {
        initCheckout(); initReadingPage();
      });
    } else { initCheckout(); initReadingPage(); }
  }

  return { KEY: KEY, WORKER_URL: WORKER_URL, CHECKOUT_ENDPOINT: CHECKOUT_ENDPOINT,
    VERIFY_ENDPOINT: VERIFY_ENDPOINT, SUCCESS_URL: SUCCESS_URL,
    sessionIdFromSearch: sessionIdFromSearch, startCheckout: startCheckout,
    verifySession: verifySession,
    SIGNS: SIGNS, SIGN_META: SIGN_META, normalize: normalize, merge: merge,
    hasData: hasData, save: save, load: load, signMasters: signMasters,
    modernReading: modernReading, buildReading: buildReading };
});
