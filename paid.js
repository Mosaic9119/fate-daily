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
  if (typeof module === "object" && module.exports) module.exports = factory(require("./places.js"), require("./forecast.js"));
  else root.FatePaid = factory(root.FatePlaces, root.FateForecast);
})(typeof self !== "undefined" ? self : this, function (Places, Forecast) {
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

  /* Dependencies are ALSO resolved lazily, at call time, from the page
     globals: index.html loads paid.js BEFORE places.js, so a Places
     captured by the factory at load time was permanently undefined on
     that page and checkout saved every birthplace blank (Perplexity
     verification, Dec 29). The factory arguments remain the first
     choice (Node tests and reading.html's load order both supply them). */
  function pageGlobal(name) {
    var g = typeof window !== "undefined" ? window
      : (typeof globalThis !== "undefined" ? globalThis : null);
    return g ? g[name] : undefined;
  }
  function placesApi() { return Places || pageGlobal("FatePlaces") || null; }
  function forecastApi() { return Forecast || pageGlobal("FateForecast") || null; }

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
    /* Place coherence: a custom place is defined by its fixed offset, so
       any IANA zone carried over from an earlier preset record must not
       survive on it (buildReading prefers tz when the record has one). */
    if (clean(input.placeName, 80) === "Custom place") input = Object.assign({}, input, { tz: "" });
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
      cardId: (Number.isInteger(input.cardId) && input.cardId >= 0 && input.cardId < 78) ? input.cardId : null,
      reversed: !!input.reversed,
      cardVisit: clean(input.cardVisit, 64),
      yearAhead: !!input.yearAhead,
      year: (Number.isInteger(input.year) && input.year >= 2020 && input.year <= 2100) ? input.year : null,
      birthDate: birthDate,
      birthTime: birthTime,
      timeKnown: !!input.timeKnown && !!birthTime,
      placeName: clean(input.placeName, 80),
      tz: /^[A-Za-z_]+\/[A-Za-z_]+$/.test(clean(input.tz, 60)) ? clean(input.tz, 60) : "",
      lat: num(input.lat), lon: num(input.lon),
      offsetHours: num(input.offsetHours),
      date: /^\d{4}-\d{2}-\d{2}$/.test(clean(input.date,10)) ? clean(input.date,10) : ""
    };
  }
  function hasData(d) {
    return !!(d && (d.sign || d.birthDate || d.question || d.person || d.cardName));
  }
  /* The tarot card <select> once stored the deck INDEX ("0") as the card
     name, which made Tarot.interpret throw and silently dropped all eight
     tarot masters from the paid reading. Map a bare index back to the
     card's name; pass real names through unchanged. */
  function cardNameFromSelectValue(v, deckList) {
    var s = v == null ? "" : String(v).trim();
    if (/^\d+$/.test(s) && deckList && deckList.length) {
      var card = deckList[Number(s)];
      if (card && card.name) return card.name;
    }
    return s;
  }
  /* The current tab visit, from sessionStorage (which survives page
     loads within the visit and dies with the tab). Used to tell a card
     drawn moments ago in THIS visit — the quiz's theme card, which a
     following chart-form checkout must keep — from a card left over in
     the saved record by an earlier visit, which a new order must not
     inherit. Empty when sessionStorage is unavailable. */
  var VISIT_KEY = "fate-daily:visit:v1";
  function currentVisitId() {
    var s = null;
    try { s = typeof sessionStorage !== "undefined" ? sessionStorage : null; }
    catch (e) { s = null; }
    if (!s) return "";
    try {
      var id = s.getItem(VISIT_KEY);
      if (!id) {
        id = "v" + Date.now().toString(36) + "-" +
          Math.random().toString(36).slice(2, 10);
        s.setItem(VISIT_KEY, id);
      }
      return id;
    } catch (e) { return ""; }
  }
  /* The fields the reading-page re-personalize form submits. With
     opts.formFinal those fields are taken from the submission exactly,
     blanks included; every other field merges as usual. */
  var FORM_FIELDS = ["sign", "focus", "focusLabel", "question", "person",
    "birthDate", "birthTime", "timeKnown", "placeName", "tz", "lat",
    "lon", "offsetHours"];
  function merge(base, extra, opts) {
    var a = normalize(base || {}), b = normalize(extra || {}), out = {};
    Object.keys(b).forEach(function (k) {
      out[k] = (b[k] !== "" && b[k] != null && b[k] !== false) ? b[k] : a[k];
    });
    /* Atomic sets (Perplexity re-check, Dec 31, 2026, 07:27 CST): the
       default rule above inherits any blank/false/null field from the
       saved record, which leaked an old birth profile into a new one —
       a new order carrying only a birth date kept the old birth time,
       birthplace and timeKnown, and a new upright card kept the old
       card's reversed flag. A birth profile and a drawn card are each
       ONE set: when the incoming record carries a birthDate, replace
       birthDate, birthTime, timeKnown, placeName, tz, lat, lon and
       offsetHours together, blanks and false included (fields the
       incoming set does not carry become blank/false, never inherited);
       likewise cardName replaces cardName, cardId and reversed
       together. This is also what lets the re-personalize form clear a
       time or a city: it passes its birth fields explicitly, blanks
       included, alongside the birth date. */
    if (b.birthDate) {
      ["birthDate", "birthTime", "timeKnown", "placeName", "tz",
        "lat", "lon", "offsetHours"].forEach(function (k) { out[k] = b[k]; });
    }
    if (b.cardName) {
      ["cardName", "cardId", "reversed"].forEach(function (k) { out[k] = b[k]; });
      /* A card arriving in a record was drawn or picked in this visit;
         stamp it so a later same-visit save can tell it apart from a
         card an earlier visit left in the saved record. */
      out.cardVisit = currentVisitId();
    }
    /* Returning-visitor leak, second half (Perplexity re-check,
       Dec 31, 2026, 13:47 CST): the atomic sets above fixed the birth
       fields and the card's own orientation, but a new order carrying
       only a birth date still inherited the saved SIGN, PERSON,
       QUESTION and CARD — the reading came out headed "Taurus · Love ·
       re: Old Person" and answered the old question under a new
       Aquarius birth date. His rules:
       1. An incoming birthDate with no sign blanks the sign;
          buildReading derives it from the Sun for that date.
       2. A birthDate that differs from the saved one starts a new
          subject: person and question are the incoming record's own
          (blank when not carried), and the card is not inherited —
          EXCEPT a card drawn in this same visit (the quiz-then-chart
          path: the quiz draws the theme card, then the chart form's
          checkout saves a different-typed birth date over it), which
          the cardVisit stamp identifies. */
    if (b.birthDate && !b.sign) out.sign = "";
    if (b.birthDate && b.birthDate !== a.birthDate) {
      out.person = b.person;
      out.question = b.question;
      if (!b.cardName) {
        var vid = currentVisitId();
        var sameVisitCard = !!(a.cardName && vid && a.cardVisit === vid);
        if (!sameVisitCard) {
          out.cardName = ""; out.cardId = null; out.reversed = false;
          out.cardVisit = "";
        }
      }
    }
    /* The reading-page form (bindForm) submits with formFinal: every
       field it shows is the visitor's final word, blanks included —
       blanking the question, person or birth date there must clear
       them, not resurrect the saved values (Perplexity re-check,
       Dec 31, 2026, 13:47 CST). Fields the form does not carry (the
       drawn card, the year-ahead product flags) still merge normally,
       so re-personalizing never erases the product that was bought. */
    if (opts && opts.formFinal) {
      FORM_FIELDS.forEach(function (k) { out[k] = b[k]; });
    }
    out.savedAt = new Date().toISOString();
    return normalize(out);
  }

  function storage() {
    try { return typeof localStorage !== "undefined" ? localStorage : null; }
    catch (e) { return null; }
  }
  function save(input, opts) {
    var s = storage(); if (!s) return null;
    var data = merge(load() || {}, input || {}, opts);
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

  /* Map the 2027 quiz's in-memory answers + theme-card draw into the
     saved reading shape. Pure and exported so the handoff is testable:
     before this existed, app.js never called save() at all and checkout
     persisted an empty record (paid readings fell back to Capricorn). */
  function quizReadingPayload(answers, draw) {
    answers = answers || {};
    var signName = answers.sign && answers.sign.name ? answers.sign.name
      : (typeof answers.sign === "string" ? answers.sign : "");
    var focus = clean(answers.focus, 20).toLowerCase();
    return {
      sign: signName.toLowerCase(),
      focus: focus,
      focusLabel: FOCUS_LABEL[focus] || "",
      birthDate: answers.birth || "",
      person: answers.name || "",
      cardName: draw && draw.card ? draw.card.name : "",
      cardId: draw && Number.isInteger(draw.cardIndex) ? draw.cardIndex : null,
      reversed: !!(draw && draw.reversed),
      yearAhead: true,
      year: 2027,
      date: new Date().toISOString().slice(0, 10)
    };
  }

  /* Sign-based six masters, personalized to sign + question/person.
     Used when no birth date was given; chart-based readings (real computed
     placements via FateGreats) replace these when a birth date exists. */
  var SIGN_SOURCE = {
    "Ptolemy": "Tetrabiblos, Book I — the natures and qualities of the planets",
    "Vettius Valens": "Anthology, Book IV, chapter 11 — annual profections and the lord of the year",
    "Dorotheus of Sidon": "Carmen Astrologicum, Book V — elections and interrogations",
    "Manilius": "Astronomica, Book II — the twelve places of the chart",
    "Abu Ma'shar": "Great Introduction — natures and dignities; On the Great Conjunctions — the great cycles",
    "William Lilly": "Christian Astrology, Book I — significators and dignities; Book II, chapters XIX–XXI — judgment of questions"
  };
  function signMasters(d) {
    var m = SIGN_META[d.sign] || SIGN_META.capricorn;
    var who = d.person ? d.person : "you";
    var q = d.question || (d.focusLabel ? d.focusLabel.toLowerCase() : "your question");
    var other = d.otherSign ? SIGN_META[d.otherSign] : null;
    var pair = other ? " against " + other.name + " (" + other.element + ", ruled by " + other.ruler + ")" : "";
    return [
      { name:"Ptolemy", work:"Tetrabiblos, 2nd century", source: SIGN_SOURCE["Ptolemy"],
        method:"Natural causes: temperament, element, benefic and malefic condition",
        reading:"Ptolemy reads " + m.name + pair + " by nature first. An " + m.element +
          " sign ruled by " + m.ruler + " does not change its temperament because the week is hard: your gift is " +
          m.gift + ", and on " + q + " that gift is the instrument, not the obstacle. Where the matter resists, he would look for excess of the element — " +
          m.shadow + " — and counsel measure before force. For " + who + ", the natural reading is steady: work with the temperament you were given, correct its excess, and the outcome follows the cause." },
      { name:"Vettius Valens", source: SIGN_SOURCE["Vettius Valens"], work:"Anthologies, 2nd century",
        method:"Fate and lived cases: lot, profection, time-lords",
        reading:"Valens asks what the year has allotted, not what you wish it had. For " + m.name +
          " on " + q + ", he would weigh the lot before the longing: some doors are timed, and knocking early only bruises the hand. His cases teach the same lesson — " +
          m.gift + " pays out on the lot's schedule. If " + who + " feels delayed, Valens reads delay as allotment, not refusal, and tells you to keep accounts of what actually arrives rather than what was promised." },
      { name:"Dorotheus of Sidon", source: SIGN_SOURCE["Dorotheus of Sidon"], work:"Verse manual, 1st century",
        method:"Houses and elections: choosing the right moment to begin",
        reading:"Dorotheus turns " + q + " into an election: not whether, but when and how you begin. For " + m.name +
          ", ruled by " + m.ruler + ", he would choose a beginning that flatters the ruler and the " + m.element +
          " triplicity, and avoid starting in anger or haste — " + m.shadow + " is exactly the false start his verses warn against. Elect the hour, state the aim plainly to " + who +
          ", and a well-chosen beginning carries half the matter by itself." },
      { name:"Manilius", source: SIGN_SOURCE["Manilius"], work:"Astronomica, 1st century",
        method:"The woven cosmos: signs as fates in an ordered whole",
        reading:"Manilius sees " + m.name + " as one thread in a woven sky" + pair +
          ". On " + q + " he would not isolate your thread: pull here and " + who +
          " moves there. Your pattern in the weave is " + m.gift + "; the knot in it is " + m.shadow +
          ". His counsel is patience with a craftsman's eye — find where your thread actually crosses the other life, tend that crossing, and stop pulling at ends that were never tied to you." },
      { name:"Abu Ma'shar", source: SIGN_SOURCE["Abu Ma'shar"], work:"Great Introduction, 9th century",
        method:"Cycles and conjunctions: the long rhythm behind a day",
        reading:"Abu Ma'shar places " + q + " inside cycles longer than your mood. " + m.name +
          ", ruled by " + m.ruler + ", is in a turning whose scale you cannot feel from inside one week. He would ask whether this is a gathering period or a spending one for " + who +
          ", and judge today's setback by the period, not the day. " + m.gift +
          " compounds across a cycle; " + m.shadow + " is how a good cycle gets wasted. Small deeds, honestly repeated, are his arithmetic." },
      { name:"William Lilly", source: SIGN_SOURCE["William Lilly"], work:"Christian Astrology, 1647",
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
    /* Records saved before the card fix may hold a deck index ("0") as
       the card name; heal them here so every consumer sees a real name. */
    if (d.cardName) d.cardName = cardNameFromSelectValue(d.cardName, deps.deck);
    var today = d.date || new Date().toISOString().slice(0, 10);
    var basis = "sign", chart = null, masters = null, consensus = null, dossier = null, forecast = null;
    if (d.birthDate && deps.Astro && deps.Greats) {
      var p = d.birthDate.split("-").map(Number);
      var hm = d.birthTime ? d.birthTime.split(":").map(Number) : [12, 0];
      /* Birth instant: prefer the saved IANA timezone (DST-correct via
         places.js), then a fixed custom-place offset. If the birth TIME
         is known but no place/zone/offset was saved, NEVER fall back to
         0°N 0°E UTC silently (that was the wrong-Ascendant defect):
         compute the planets for noon with the angles withheld and flag
         placeMissing so the page can ask for the birthplace. */
      var birthUtc, timeForChart = d.timeKnown, placeMissing = false;
      var Pl0 = placesApi();
      if (d.timeKnown && d.tz && Pl0) {
        birthUtc = Pl0.localToUtc(p[0], p[1], p[2], hm[0], hm[1], d.tz);
      } else if (d.timeKnown && d.offsetHours != null) {
        birthUtc = new Date(Date.UTC(p[0], p[1] - 1, p[2], hm[0], hm[1]) - d.offsetHours * 3600000);
      } else if (d.timeKnown) {
        birthUtc = new Date(Date.UTC(p[0], p[1] - 1, p[2], 12, 0));
        timeForChart = false; placeMissing = true;
      } else {
        birthUtc = new Date(Date.UTC(p[0], p[1] - 1, p[2], 12, 0));
      }
      chart = deps.Astro.natalChart(birthUtc,
        d.lat != null ? d.lat : 0, d.lon != null ? d.lon : 0, timeForChart);
      chart.placeMissing = placeMissing;
      /* The year-ahead forecast (the 2027 quiz product): twelve months
         computed from THIS chart — new moons, solar houses, slow-planet
         backdrop, strongest transits, focus-house hits. Built only when
         the record asks for it; never fabricated when no chart exists. */
      var Fc = deps.Forecast || forecastApi();
      if (d.yearAhead && Fc) {
        try { forecast = Fc.computeForecast(chart, d.year || 2027, d.focus); }
        catch (e) { forecast = null; }
      }
      var sun = chart.planets.filter(function (x) { return x.name === "Sun"; })[0];
      if (sun && !d.sign) d.sign = sun.sign.toLowerCase();
      var cardForGreats = d.cardName || null;
      var g = deps.Greats.interpret(chart, birthUtc, today, cardForGreats,
        { question: d.question, focus: d.focus, person: d.person });
      masters = g.masters; consensus = g.consensus; basis = "chart";
      /* The advertised dossier: one computed entry on the house of the
         buyer's question — placement, house, condition, technique,
         authority, source, interpretation, method disagreement. */
      if (g.topic && g.topic.ruler && deps.Greats.SIGN_RULER) {
        var t = g.topic, ruler = t.ruler, SR = deps.Greats.SIGN_RULER;
        var domiciled = SR[ruler.sign] === ruler.name;
        dossier = {
          topic: t.label, house: t.house,
          placement: ruler.name + " at " + ruler.formatted,
          houseText: "House " + t.house + " — " + t.label +
            " (whole-sign house of " + t.sign + ", from your Ascendant)",
          condition: (domiciled
              ? ruler.name + " stands in its own domicile in " + ruler.sign +
                ": strong essential dignity in traditional rulership. "
              : ruler.name + " stands in " + ruler.sign + ", the domicile of " +
                SR[ruler.sign] + ". ") +
            (ruler.retrograde ? "Retrograde: its action turns inward and repeats."
              : "Direct in motion, neither retrograde nor combust-checked here."),
          technique: g.profection
            ? "Annual profection: at age " + g.profection.age + " the year activates house " +
              g.profection.house + " (" + g.profection.sign + "), and " + g.profection.lord +
              " is lord of the year" +
              (g.profection.house === t.house
                ? " — the very house of your question, so the year itself carries this matter."
                : " — so this matter is read against a year themed on " + g.profection.topic + ".")
            : "Annual profection needs a birth time; without one the year-theme cannot be set.",
          authority: "Vettius Valens for the natal year; William Lilly for the question as asked",
          source: "Valens, Anthology, Book IV, chapter 11 (annual profections); " +
            "Lilly, Christian Astrology, Book II, chapters XIX–XXI (judgment of questions)",
          interpretation: ruler.name + " rules the house of " + t.label + " from your " +
            (ruler.house ? ruler.house + " house" : "chart") + ", and the council reads this day as " +
            g.consensus.toneWord + " overall; the testimony on your question is carried by " +
            ruler.name + "'s condition above and by each master's passage on the matter below.",
          disagreement: "Valens reads the matter from the natal chart and its profected year; " +
            "Lilly would not start there for a specific question — his method casts a horary chart " +
            "for the moment of asking and judges by significators, reception and applying aspects. " +
            "The dossier keeps the two inputs separate rather than blending them."
        };
      }
      chart = { planets: chart.planets, ascendant: chart.ascendant,
        midheaven: chart.midheaven, sect: g.sect, lot: g.lot,
        profection: g.profection, moonPhase: g.moonPhase,
        placeMissing: chart.placeMissing, placeName: d.placeName || "" };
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
        var tarotOpts = {
          reversed: reversed,
          question: d.question || d.focusLabel || "",
          person: d.person || (d.sign ? SIGN_META[d.sign].name : ""),
          dayISO: today
        };
        /* Perplexity re-run, Dec 29: Tarot.interpret needs the deck CARD
           OBJECT (it carries upright/reversed meanings); passing the name
           string alone left parseCard with empty meanings, so every paid
           tarot reading printed the filler "a turning in the matter at
           hand" (156/156 cards, both orientations). Look the card up in
           the deck and pass the object; fall back to the name only when
           no deck is available. */
        var deckCard = null;
        if (deps.deck && deps.deck.length) {
          if (d.cardId != null && deps.deck[d.cardId] &&
              deps.deck[d.cardId].name === cardName) deckCard = deps.deck[d.cardId];
          if (!deckCard) for (var dk = 0; dk < deps.deck.length; dk++) {
            if (deps.deck[dk].name === cardName) { deckCard = deps.deck[dk]; break; }
          }
        }
        try {
          tarot = deps.Tarot.interpret(deckCard || cardName, tarotOpts);
        } catch (e) {
          /* A saved name the deck no longer knows (e.g. a legacy index
             string) must not silently erase the whole tarot section:
             fall back to the deterministic pull for this person+day. */
          tarot = null;
          if (deps.deck && deps.deck.length && deps.Tarot.pull) {
            try {
              var rescue = deps.Tarot.pull(deps.deck, today,
                (d.person || "") + "|" + (d.question || d.focus || d.sign));
              tarotOpts.reversed = rescue.reversed;
              tarot = deps.Tarot.interpret(rescue.card, tarotOpts);
            } catch (e2) { tarot = null; }
          }
        }
      }
    }
    /* Persist the selected card by ID + orientation alongside its name,
       so the record survives deck renames and ID 0 (The Fool) is never
       mistaken for "no card" downstream. */
    if (deps.deck && d.cardName && d.cardId == null) {
      for (var ci = 0; ci < deps.deck.length; ci++) {
        if (deps.deck[ci].name === d.cardName) { d.cardId = ci; break; }
      }
    }
    if (tarot && tarot.card && d.cardId == null && deps.deck) {
      for (var cj = 0; cj < deps.deck.length; cj++) {
        if (deps.deck[cj].name === tarot.card.name) { d.cardId = cj; break; }
      }
    }
    return {
      data: d, date: today, basis: basis, chart: chart, dossier: dossier,
      signName: d.sign ? SIGN_META[d.sign].name : "",
      masters: masters, consensus: consensus,
      modern: modernReading(d),
      doctrineMap: DOCTRINE_MAP, tarot: tarot, forecast: forecast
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
    /* ATOMIC BIRTH PROFILES (Astra's independent recheck, Dec 29 20:50
       CST, on main 2e952bf): the old gather picked each field from
       whichever form happened to supply it first — birth date/time from
       one form, the unknown-time flag from another form's checkbox
       (the first checkbox element that EXISTED won, checked or not),
       and the city by a cross-form score — so a chart built in the
       Chart form (Chicago, unknown-time checked) came out with the
       Greats form's stale New York city and timeKnown=true. Wrong city
       AND a wrongly-claimed known time. The fix: choose ONE profile
       source and take ALL of its fields together — date, time, its own
       unknown-time checkbox, its own city select, its own custom-place
       fields. Priority among profiles that carry a birth date is the
       historical order (greats, chart, cmp-a); a profile with no date
       never lends its city, time or checkbox to another profile's
       date. cmp-b is the OTHER person in a comparison, never used. */
    var profiles = [
      { p: "greats", unk: "greats-unknown" },
      { p: "chart", unk: "chart-unknown-time" },
      { p: "cmp-a", unk: "cmp-a-unknown" }
    ].map(function (cfg) {
      var unkEl = document.getElementById(cfg.unk);
      return {
        p: cfg.p,
        date: val(cfg.p + "-date"), time: val(cfg.p + "-time"),
        unknown: !!(unkEl && unkEl.checked),
        lat: val(cfg.p + "-lat"), lon: val(cfg.p + "-lon"),
        offsetHours: val(cfg.p + "-offset")
      };
    });
    var active = null;
    for (var pi = 0; pi < profiles.length; pi++) {
      if (profiles[pi].date) { active = profiles[pi]; break; }
    }
    if (active) {
      out.birthDate = active.date;
      out.birthTime = active.time || "";
      out.lat = active.lat || ""; out.lon = active.lon || "";
      out.offsetHours = active.offsetHours || "";
    } else {
      /* No dated profile: a verdict/quiz date may still be on the page
         (those forms carry no time/city of their own, so nothing is
         borrowed for them), and the city fallback below may still save
         a genuinely picked place on its own. */
      out.birthDate = val("verdict-birth-date") || val("quiz-date") || "";
      out.birthTime = ""; out.lat = ""; out.lon = ""; out.offsetHours = "";
    }
    out.timeKnown = !!out.birthTime && !(active && active.unknown);
    /* The birthplace the visitor actually picked lives in the city
       <select>s (indices into the shared CITIES table). With an active
       profile, ONLY that profile's select is read. With no active
       profile, the best genuinely-picked city across the forms may
       still save (the long-standing no-date checkout path). On
       index.html (paid.js loads before places.js) Places is resolved
       lazily at call time, so the select is actually read (Perplexity
       verification, Dec 29: "checkout saves the place as blank"). */
    var Pl = placesApi();
    if (Pl) {
      var cityPairs = active ? [[active.p + "-city", active.p]]
        : [["greats-city", "greats"], ["chart-city", "chart"], ["cmp-a-city", "cmp-a"]];
      var chosen = null, chosenScore = -1;
      for (var ci = 0; ci < cityPairs.length; ci++) {
        var sel = document.getElementById(cityPairs[ci][0]);
        if (!sel) continue;
        var place = Pl.resolvePlace(sel.value, {
          lat: val(cityPairs[ci][1] + "-lat"), lon: val(cityPairs[ci][1] + "-lon"),
          offsetHours: val(cityPairs[ci][1] + "-offset")
        });
        if (!place) continue;
        var sIdx = parseInt(sel.value, 10);
        /* An untouched preset is not a choice — not even Fargo, and
           not even when a birth time was typed into the same form.
           Perplexity's PASS re-check (Dec 29 evening) caught the old
           birth-fields exception doing exactly that: time entered in
           the chart form + city list never touched silently saved a
           Fargo birthplace, and the paid reading computed a Fargo
           chart. A preset counts only when the visitor actually moved
           the select (data-touched, set by each form's change handler)
           or picked a non-default city; a filled custom place counts
           as before. With no real choice anywhere, no place is saved
           and buildReading withholds the angles and asks — its own
           long-standing rule. */
        var touched = sel.getAttribute && sel.getAttribute("data-touched") === "1";
        var score = place.name === "Custom place" ? 2
          : (sIdx > 0 || touched ? 1 : -1);
        if (score < 0) continue;
        if (score > chosenScore) { chosen = place; chosenScore = score; }
      }
      if (chosen) {
        out.placeName = chosen.name; out.tz = chosen.tz || "";
        out.lat = chosen.lat; out.lon = chosen.lon;
        out.offsetHours = chosen.offsetHours != null ? chosen.offsetHours : "";
      }
    }
    out.person = val("tg-person") || val("greats-name") || val("cmp-b-name") || "";
    out.question = val("tg-question") || "";
    /* The tarot card is gathered ONLY when the visitor actually used
       the Tarot Greats section (tarot-greats-ui marks #tg-card
       data-touched on change / pull / submit). The unguarded version
       read the select's untouched default — "The Fool", its first
       option — on EVERY checkout click, and merge() then overwrote
       the card the 2027 quiz had drawn and saved (Perplexity
       verification, Dec 29: the quiz drew Three of Swords, the paid
       page read The Fool). */
    var tgSel = typeof document !== "undefined" && document.getElementById("tg-card");
    if (tgSel && tgSel.getAttribute && tgSel.getAttribute("data-touched") === "1" && tgSel.value) {
      out.cardName = cardNameFromSelectValue(tgSel.value,
        typeof TAROT_DECK !== "undefined" ? TAROT_DECK : null);
      var orient = val("tg-orientation");
      if (orient) out.reversed = /rev/i.test(orient);
    }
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
        esc(m.keyFactors.join(" · ")) + '</p>' : "") +
      (m.source ? '<p class="verdict-method"><span>Method source</span> ' +
        esc(m.source) + '</p>' : "") + '</article>';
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
        '</p>' +
        (r.chart.placeMissing
          ? '<p class="notice">Your birthplace was not saved with this reading, so your Rising sign, houses, Lot of Fortune and profection are withheld rather than guessed. Add your birthplace in the re-personalize form below and regenerate — the chart will use your real local time.</p>'
          : (r.chart.placeName && d.timeKnown && d.birthTime ? '<p class="tiny">Birthplace: ' + esc(r.chart.placeName) + ' — local birth time converted with its real timezone.</p>' : "")) +
        '</div>';
    }
    if (r.dossier) {
      var dz = r.dossier;
      var dRows = [["Placement", dz.placement], ["House", dz.houseText],
        ["Condition / dignity", dz.condition], ["Activated technique", dz.technique],
        ["Historical authority", dz.authority], ["Primary source", dz.source],
        ["Interpretation", dz.interpretation], ["Method disagreement", dz.disagreement]];
      html += '<div class="doctrine-box"><p class="verdict-label">Your dossier — the house of ' +
        esc(dz.topic) + '</p><table class="dossier-table">' +
        dRows.map(function (row) {
          return '<tr><th scope="row">' + esc(row[0]) + '</th><td>' + esc(row[1]) + '</td></tr>';
        }).join("") + '</table></div>';
    }
    html += '<p class="tiny">Read the primary sources behind these methods in the Archives: ' +
      '<a href="archives.html#tetrabiblos@BOOK THE FIRST">Ptolemy, Tetrabiblos</a> · ' +
      '<a href="archives.html#christian-astrology">Lilly, Christian Astrology</a> · ' +
      '<a href="archives.html#anthology">Valens, Anthology (catalogue + Editions)</a>.</p>';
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
    if (r.forecast) {
      html += '<h2 class="verdict-headline">Your ' + r.forecast.year + ', month by month.</h2>' +
        '<p class="muted">Computed from your chart: each month\'s New Moon, the Sun\'s house, ' +
        'the Jupiter–Saturn backdrop, and the strongest transiting contact, read against your chosen focus. ' +
        esc(r.forecast.houseBasis) + '.</p>' +
        r.forecast.months.map(function (m) {
          return '<div class="doctrine-box"><p class="verdict-label">' + esc(m.label) + '</p>' +
            '<p class="muted">' + esc(m.theme) + '</p></div>';
        }).join("");
    } else if (d.yearAhead) {
      html += '<div class="doctrine-box"><p class="verdict-label">Your year ahead</p>' +
        '<p class="muted">The month-by-month forecast is computed from a birth chart. Add your birth date ' +
        '(and, for exact houses, your birth time and place) in the re-personalize form below and regenerate — ' +
        'the twelve months will be built from your real chart, not a sign template.</p></div>';
    }
    if (typeof window !== "undefined" && window.FateJournal && window.FateJournal.saveReading) {
      html += '<p><button type="button" id="rf-journal-save">Save this reading to your Book of Fate</button> ' +
        '<span class="tiny" id="rf-journal-saved"></span></p>';
    }
    html += '<p class="tiny">Keep this page bookmarked, link private — it re-verifies your payment, then regenerates here from the details saved on this device. ' +
      'Questions or a duplicate charge: <a href="mailto:fatedailyapp@gmail.com">fatedailyapp@gmail.com</a>. ' +
      'For entertainment only.</p>';
    el.innerHTML = html;
  }

  function formHtml(d) {
    d = d || {};
    var Places = placesApi();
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
      (Places ? '<label>Birthplace <select id="rf-city"' +
        (d.placeName ? ' data-saved-place="1"' : '') + '>' +
        Places.CITIES.map(function (c, i) {
          var selIdx = d.placeName === "Custom place" ? Places.CUSTOM_INDEX
            : Places.indexOfName(d.placeName || "");
          return '<option value="' + i + '"' + (i === (selIdx >= 0 ? selIdx : 0) ? " selected" : "") + '>' +
            esc(c[0]) + '</option>';
        }).join("") + '</select></label>' +
        '<div id="rf-custom"' + (d.placeName === "Custom place" ? "" : " hidden") + '>' +
        '<label>Latitude <input id="rf-lat" type="number" step="0.0001" value="' + esc(d.lat != null ? d.lat : "") + '"></label>' +
        '<label>Longitude (west is negative) <input id="rf-lon" type="number" step="0.0001" value="' + esc(d.lon != null ? d.lon : "") + '"></label>' +
        '<label>UTC offset in hours <input id="rf-offset" type="number" step="0.25" value="' + esc(d.offsetHours != null ? d.offsetHours : "") + '"></label></div>'
        : "") +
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
      var reading = buildReading(data, deps);
      renderReading(el, reading);
      var saveBtn = document.getElementById("rf-journal-save");
      if (saveBtn && window.FateJournal && window.FateJournal.saveReading) {
        saveBtn.addEventListener("click", function () {
          window.FateJournal.saveReading(reading);
          var note = document.getElementById("rf-journal-saved");
          if (note) note.textContent = "Saved — find it in your Book of Fate (journal.html).";
          saveBtn.disabled = true;
        });
      }
      if (formHost) formHost.innerHTML =
        '<details class="verdict-depth"><summary>Change your details / re-personalize</summary>' +
        formHtml(normalize(data)) + '</details>';
      bindForm();
    }
    function bindForm() {
      var form = document.getElementById("reading-form");
      if (!form) return;
      var rfCity = document.getElementById("rf-city");
      var Pl2 = placesApi();
      if (rfCity && Pl2) {
        rfCity.addEventListener("change", function () {
          rfCity.setAttribute("data-touched", "1");
          var custom = document.getElementById("rf-custom");
          if (custom) custom.hidden = Number(rfCity.value) !== Pl2.CUSTOM_INDEX;
        });
      }
      form.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var place = (rfCity && Pl2) ? Pl2.resolvePlace(rfCity.value, {
          lat: val("rf-lat"), lon: val("rf-lon"), offsetHours: val("rf-offset")
        }) : null;
        /* Same rule as the checkout gather: an untouched default is
           not a choice. If this form opened with no saved birthplace
           (no data-saved-place) and the visitor never moved the city
           list, a birth time typed here must not manufacture a Fargo
           birthplace — save no place, and buildReading withholds the
           angles and asks for the birthplace instead. */
        if (place && rfCity && place.name !== "Custom place" &&
            parseInt(rfCity.value, 10) === 0 &&
            rfCity.getAttribute("data-touched") !== "1" &&
            rfCity.getAttribute("data-saved-place") !== "1") {
          place = null;
        }
        /* formFinal: this form IS the visitor's current word on every
           field it shows — a blanked question, person or birth date
           stays blank instead of resurrecting the saved values
           (Perplexity re-check, Dec 31, 2026, 13:47 CST). */
        var data = save({
          sign: val("rf-sign"), focus: val("rf-focus"),
          question: val("rf-question"), person: val("rf-person"),
          birthDate: val("rf-birth"), birthTime: val("rf-time"),
          timeKnown: !!val("rf-time"),
          placeName: place ? place.name : "",
          tz: place ? (place.tz || "") : "",
          lat: place ? place.lat : "", lon: place ? place.lon : "",
          offsetHours: place && place.offsetHours != null ? place.offsetHours : ""
        }, { formFinal: true });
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
    cardNameFromSelectValue: cardNameFromSelectValue,
    quizReadingPayload: quizReadingPayload,
    gatherFromPage: gatherFromPage,
    modernReading: modernReading, buildReading: buildReading };
});
