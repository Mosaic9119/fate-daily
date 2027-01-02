/* Fate Daily — paid Council of Masters reading delivery, payment-verified.
 * Checkout buttons POST to the fate-daily-verify Cloudflare Worker, which
 * creates a Stripe Checkout Session; the browser redirects to Stripe.
 * Before leaving, the visitor's sign/question/person/birth details are
 * saved to localStorage on THIS device. They reach a server only if
 * the buyer later chooses to save the finished reading to a member
 * account (the accounts panel below) — never as part of checkout.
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

  /* The birthplace field speaks back (Mosaic's live catch,
   * Dec 31, 2026: he typed "San Antonio, Tx" at sign-up and the
   * strict name lookup dropped it silently — text into a void).
   * The field offers the chart's own place list as suggestions,
   * names the real place the typed text resolves to, and says
   * plainly when it resolves to nothing: the text still saves as
   * a note on the profile, but the chart can't use it. A value
   * that resolves is submitted in the table's own spelling, so
   * what the member sees is what the chart selects. */
  function birthplaceValue(inputId) {
    var input = document.getElementById(inputId);
    var v = input ? String(input.value || "").trim() : "";
    if (!v) return "";
    var P = placesApi();
    var r = P && typeof P.resolveTypedPlace === "function" ? P.resolveTypedPlace(v)
      : (P && typeof P.resolveByName === "function" ? P.resolveByName(v) : null);
    return r ? r.name : v;
  }
  function wireBirthplace(inputId, noteId) {
    var input = document.getElementById(inputId);
    if (!input) return;
    var P = placesApi();
    var noteEl = document.getElementById(noteId);
    function update() {
      if (!noteEl) return;
      var v = String(input.value || "").trim();
      if (!v) { noteEl.textContent = ""; return; }
      var r = P && typeof P.resolveTypedPlace === "function" ? P.resolveTypedPlace(v) : null;
      noteEl.textContent = r
        ? "Chart place: " + r.name + " \u2014 the chart will use this place."
        : "Not a place the chart knows yet \u2014 pick from the list, or leave it " +
          "as a note on your profile. It stays on your profile either way, " +
          "but the chart can't use it until it matches a place on the list.";
    }
    /* Suggestions as the member types \u2014 the field is labeled
     * "City, region," and means it: the presets first, then the
     * gazetteer (every US place of 5,000+ people, world cities of
     * 15,000+, GeoNames data) once it has loaded. Choosing one
     * puts the resolved place in the field, not raw text. */
    var box = null;
    if (typeof document.createElement === "function") {
      box = document.createElement("div");
      box.className = "place-suggest";
      box.hidden = true;
      if (input.parentNode) input.parentNode.insertBefore(box, input.nextSibling);
    }
    var current = [];
    function hide() { if (box) box.hidden = true; }
    function render() {
      var v = String(input.value || "").trim();
      if (!v || !P || typeof P.searchPlaces !== "function") { hide(); return; }
      current = P.searchPlaces(v, 8);
      if (!current.length || !box) { hide(); return; }
      box.innerHTML = current.map(function (p, i) {
        return '<button type="button" data-place="' + i + '">' + esc(p.name) + "</button>";
      }).join("") + '<p class="tiny place-credit">Place data \u00a9 GeoNames (CC BY 4.0)</p>';
      box.hidden = false;
      Array.prototype.forEach.call(box.querySelectorAll("[data-place]"), function (b) {
        /* Selection fires on mousedown AND on click (Astra's
         * mousedown-only residual, Jan 1, 2027): mousedown wins the
         * race against the field's blur, but a tap that lands as a
         * click — and the keyboard, where Enter/Space on a focused
         * suggestion button fires click, never mousedown — must
         * select too. choose() is idempotent when both fire. */
        function choose(ev) {
          if (ev && ev.preventDefault) ev.preventDefault();
          var p = current[Number(b.getAttribute("data-place"))];
          if (p) { input.value = p.name; update(); }
          hide();
        }
        b.addEventListener("mousedown", choose);
        b.addEventListener("click", choose);
      });
    }
    var timer = null;
    input.addEventListener("input", function () {
      update();
      if (timer) clearTimeout(timer);
      timer = setTimeout(render, 120);
    });
    input.addEventListener("focus", function () {
      if (P && typeof P.ensureGazetteer === "function") {
        P.ensureGazetteer().then(function () { update(); render(); });
      }
      render();
    });
    input.addEventListener("blur", function () { setTimeout(hide, 150); });
    update();
  }
  /* Normalize anything the funnel/forms hand us into one saved shape. */
  function normalize(input) {
    input = input || {};
    var sign = clean(input.sign, 20).toLowerCase();
    if (SIGNS.indexOf(sign) < 0) sign = "";
    var focus = clean(input.focus, 20).toLowerCase();
    if (!FOCUS_LABEL[focus]) focus = focus ? "" : "";
    /* Real calendar/clock validation (Astra residual, Jan 1, 2027,
       19:32 CST): the shape regex alone accepted 1990-02-31 and
       99:99, and checkoutBlockReason then passed an invalid date.
       A date must exist on the calendar (leap years included) and a
       time must be a real time of day, or it normalizes to empty —
       the same treatment as a malformed string. */
    function realDate(s) {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || "");
      if (!m) return "";
      var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
      if (mo < 1 || mo > 12 || d < 1 || d > 31) return "";
      var dt = new Date(Date.UTC(y, mo - 1, d));
      return (dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 &&
        dt.getUTCDate() === d) ? s : "";
    }
    function realTime(s) {
      var m = /^(\d{2}):(\d{2})$/.exec(s || "");
      if (!m) return "";
      return (Number(m[1]) <= 23 && Number(m[2]) <= 59) ? s : "";
    }
    var birthDate = realDate(clean(input.birthDate, 10));
    var birthTime = realTime(clean(input.birthTime, 5));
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
      date: realDate(clean(input.date, 10)),
      /* The card's DRAW date — a separate fact from `date`, the
         reading/purchase date (Astra, Dec 31, 2026, 16:31: "Separate
         saved card's draw date from immutable purchase/reading date;
         label each if they differ"). Records saved before the split
         carry only `date`, which their draw stamped; consumers fall
         back to it for the draw date (see savedDisclosure). */
      cardDate: realDate(clean(input.cardDate, 10)),
      /* Draft identity (Astra 15:32 + Perplexity 16:30, Dec 31,
         2026): every ORDER gets its own draft — see save(). These
         fields are device-side bookkeeping only; the account
         sanitizer on the services Worker never carries them. */
      draftId: clean(input.draftId, 64),
      draftVisit: clean(input.draftVisit, 64),
      draftOrdered: !!input.draftOrdered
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
     loads within the visit and dies with the tab). It is the visit a
     draft belongs to (draftVisit, below): a record begun in an
     earlier visit is prefill for a new order, never its draft. Empty
     when sessionStorage is unavailable. */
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
  function todayStr() { return new Date().toISOString().slice(0, 10); }
  function newDraftId() {
    return "d" + Date.now().toString(36) + "-" +
      Math.random().toString(36).slice(2, 10);
  }
  /* Is the stored record the CURRENT draft a save may merge into?
     A draft is current only while it carries a draft id, was begun
     in this visit, and has not been sealed by a checkout — with one
     deliberate exception: an EXPLICIT resume (opts.resumeOrder) may
     still merge into the sealed draft, because that save is the
     same order deliberately reopened. The only caller that may pass
     it is initCheckout, and only for a retry of the SAME checkout
     attempt — identified by the live pendingCheckout in page
     memory (the Stripe URL already obtained for that draft),
     never inferred from the visit alone (Astra's retest, Dec 31,
     2026, 17:32 CST: the first draft-identity build let ANY
     checkout save merge into ANY sealed same-visit draft, so a
     direct checkout click after an order silently reused the old
     draft's identity — and, for sign-only or same-DOB gathers, its
     subject. pendingCheckout is cleared on pagehide, so a page
     restored from cache starts a new purchase, not a retry.)
     Any other save after a seal — a new funnel run, a new birth
     date, a direct checkout click — begins a NEW draft, and so
     does any save whose stored draft belongs to an earlier visit.
     When sessionStorage is unavailable the visit id is empty on both
     sides and currency rests on the draft id and the seal alone —
     the same degradation the old cardVisit stamp had. */
  function draftIsCurrent(rec, opts) {
    if (!rec || !rec.draftId) return false;
    if (rec.draftVisit !== currentVisitId()) return false;
    if (!rec.draftOrdered) return true;
    return !!(opts && opts.resumeOrder);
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
      /* A card arriving in a record was drawn or picked in this
         visit; stamp the visit (kept for record continuity) and the
         DRAW date — the day this card was drawn, a separate fact
         from the record's reading/purchase date (Astra, Dec 31,
         16:31). The incoming record's own cardDate wins, then its
         date (the funnel's verdict and the quiz both date their
         draw), then today. */
      out.cardVisit = currentVisitId();
      out.cardDate = b.cardDate || b.date || todayStr();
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
          subject ENTIRELY (extended by Astra's residuals, Dec 31,
          15:32): not only person and question but also the focus,
          the partner sign and the year-ahead product flags are the
          incoming record's own — a changed-DOB-only save inherits
          none of the old subject's Love focus, partner sign or 2027
          flags. The card is not inherited either — with ONE
          exception, narrower than the old visit stamp (Perplexity,
          Dec 31, 16:30: "same-visit is not same-draft"): a card
          drawn for THIS draft survives into this draft's CHECKOUT
          (the quiz-then-chart path: the quiz draws the theme card,
          then the chart form's checkout click saves a
          different-typed birth date over it). save() signals that
          one case with opts.sameDraftCard; every other changed-DOB
          save drops the card, its reversed flag and its draw date. */
    if (b.birthDate && !b.sign) out.sign = "";
    /* The subject reset runs only when a new subject is actually
       beginning. Two saves must NOT trigger it (Astra's retest of
       the draft-identity build, Dec 31, 2026, 17:32 CST):
       - formFinal: the reading-page form is the buyer re-personalizing
         the order they already bought — an explicitly resumed order.
         The form does not carry the card or the year-ahead product
         flags, so resetting them off the form's blanks would erase
         the purchased product; those fields merge normally instead
         (the formFinal block below still pins every field the form
         DOES carry, the changed birth set included).
       - sameDraftCard (this draft's own checkout, below): the reset
         still takes the incoming record's subject fields, but the
         PRODUCT flags are the draft's own — a quiz that began this
         draft with the year-ahead product does not lose it because
         the chart form's checkout gather carries a different birth
         date and no flags of its own. */
    if (b.birthDate && b.birthDate !== a.birthDate &&
        !(opts && opts.formFinal)) {
      out.person = b.person;
      out.question = b.question;
      out.focus = b.focus;
      out.focusLabel = b.focusLabel;
      out.otherSign = b.otherSign;
      if (opts && opts.sameDraftCard) {
        out.yearAhead = b.yearAhead || a.yearAhead;
        out.year = b.year != null ? b.year : a.year;
      } else {
        out.yearAhead = b.yearAhead;
        out.year = b.year;
      }
      if (!b.cardName) {
        var keepCard = !!(opts && opts.sameDraftCard && a.cardName);
        if (!keepCard) {
          out.cardName = ""; out.cardId = null; out.reversed = false;
          out.cardVisit = ""; out.cardDate = "";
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
  /* The draft model (Astra 15:32 + Perplexity 16:30, Dec 31, 2026 —
     the checkers' agreed cure for the three new-order leaks). Every
     ORDER gets its own draft identity:
     - While a draft is current (draftIsCurrent), funnel saves and
       the checkout gather merge into it — that is one order being
       built, and it is the only place merge()'s inheritance rules
       may run.
     - A checkout save (opts.checkout, from initCheckout only) seals
       the draft as an order and stamps the PURCHASE date. A later
       funnel save then begins a NEW draft — so a second order in
       the same tab inherits nothing from the first, not even a card
       drawn in the same visit (the old cardVisit exception mistook
       a visit for a draft).
     - A stored record from an earlier visit, or one sealed by a
       checkout, is PREFILL: the buyer can see it (the saved-details
       disclosure names it) and edit it (the reading-page form,
       opts.formFinal, edits the record in front of them — their own
       order, explicitly resumed). It is never silently merged into
       a new order: a save that finds no current draft starts fresh
       from the incoming record alone, with a new draft id and
       TODAY's date — a fresh order never defaults to a previous
       order's date (Astra, Dec 31, 16:31). */
  function save(input, opts) {
    var s = storage(); if (!s) return null;
    /* opts.baseRecord / opts.storageKey (the reading page's session
       snapshots): by default a save merges into and writes the one
       global draft record (KEY). A save bound to a verified order
       passes the order's own snapshot as its base and the snapshot's
       key as its destination, so re-personalizing one order can
       never read or overwrite another order's draft. */
    var stored = (opts && opts.baseRecord !== undefined)
      ? opts.baseRecord : load();
    var data;
    if (opts && opts.formFinal) {
      data = merge(stored || {}, input || {}, opts);
      if (stored) {
        data.draftId = stored.draftId;
        data.draftVisit = stored.draftVisit;
        data.draftOrdered = stored.draftOrdered;
      }
    } else if (draftIsCurrent(stored, opts)) {
      /* The quiz-card exception belongs to this draft's own
         checkout: a checkout save merging into the still-open draft
         the card was drawn for (quiz-then-chart), or into the
         sealed draft of the SAME checkout attempt explicitly
         resumed (opts.resumeOrder — the swallowed-navigation
         retry). Any other checkout save that finds a sealed draft
         never reaches this branch at all: draftIsCurrent refuses
         it, and the save below starts the new purchase's own
         draft from the gather alone. */
      var keepCard = !!(opts && opts.checkout &&
        (!stored.draftOrdered || opts.resumeOrder));
      data = merge(stored, input || {},
        Object.assign({}, opts, { sameDraftCard: keepCard }));
      data.draftId = stored.draftId;
      data.draftVisit = stored.draftVisit;
      data.draftOrdered = stored.draftOrdered;
    } else {
      data = normalize(input || {});
      var drawn = data.cardDate || data.date;
      data.draftId = newDraftId();
      data.draftVisit = currentVisitId();
      data.draftOrdered = false;
      data.date = todayStr();
      data.cardDate = data.cardName ? (drawn || todayStr()) : "";
    }
    if (opts && opts.checkout) {
      data.draftOrdered = true;
      data.date = todayStr();
    }
    if (!hasData(data)) return null;
    var destKey = (opts && opts.storageKey) || KEY;
    try { s.setItem(destKey, JSON.stringify(data)); } catch (e) { return null; }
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
  /* Session → order snapshots (Astra's retest, Dec 31, 2026, 17:32
     CST): the reading page used to verify the session and then read
     the ONE global draft record — so an old paid link reopened after
     a new draft had begun rendered the NEW person's data under the
     OLD order's payment. Every order now also leaves an immutable
     snapshot of its sealed record, keyed by its own Stripe session
     id (written at checkout, when the session is created). The
     reading page for session S renders S's snapshot — never the
     global last draft — and re-personalizing from that page edits
     S's snapshot only. A verified session with no snapshot on this
     device (paid elsewhere, storage cleared, a link from before
     snapshots existed) gets the entry form: the visitor
     personalizes THAT order intentionally, and the submission
     becomes its snapshot. The guest path is unchanged — payment is
     still verified with Stripe before anything renders. */
  var ORDER_PREFIX = KEY + ":order:";
  function orderKey(sessionId) {
    return /^cs_[A-Za-z0-9_]+$/.test(sessionId || "")
      ? ORDER_PREFIX + sessionId : "";
  }
  function saveOrderSnapshot(sessionId, record) {
    var s = storage(); if (!s) return null;
    var key = orderKey(sessionId);
    if (!key || !record) return null;
    var d = normalize(record);
    if (!hasData(d)) return null;
    try { s.setItem(key, JSON.stringify(d)); } catch (e) { return null; }
    return d;
  }
  function loadOrderSnapshot(sessionId) {
    var s = storage(); if (!s) return null;
    var key = orderKey(sessionId);
    if (!key) return null;
    try {
      var raw = s.getItem(key);
      if (!raw) return null;
      var d = normalize(JSON.parse(raw));
      return hasData(d) ? d : null;
    } catch (e) { return null; }
  }
  /* Sign-out hygiene (Perplexity's phone test, Jan 1, 2027): the
     order draft and the per-order snapshots hold birth details in
     this device's local storage. They are the visitor's own while
     they work, but sign-out must not leave them behind for the
     next person who picks up the phone — after Perplexity signed
     out, the home page's order box still showed his birth date,
     time and city. The account page's sign-out and account
     deletion call this. Server-side saved readings are untouched:
     signing back in restores them from the account. */
  function clearLocalReading() {
    var s = storage(); if (!s) return;
    try {
      var keys = [];
      for (var i = 0; i < s.length; i++) {
        var k = s.key(i);
        if (k === KEY || (k && k.indexOf(ORDER_PREFIX) === 0)) keys.push(k);
      }
      keys.forEach(function (k) { try { s.removeItem(k); } catch (e) {} });
    } catch (e) { /* storage unavailable: nothing persisted to clear */ }
  }

  /* The session id rides inside the Stripe checkout URL the Worker
     returns (https://checkout.stripe.com/c/pay/cs_...), so the
     snapshot can be bound to the session the moment it exists —
     before the visitor leaves for Stripe. */
  function sessionIdFromUrl(url) {
    var m = /cs_[A-Za-z0-9_]+/.exec(String(url || ""));
    return m ? m[0] : "";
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
    /* The payload's date is the DRAW's day — the theme card is drawn
       as the payload is built. It rides as cardDate (the draw date)
       and, for continuity with records saved before the split, as
       date too; save() stamps the order's own reading date when the
       draft is sealed at checkout. */
    var drawnOn = new Date().toISOString().slice(0, 10);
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
      date: drawnOn,
      cardDate: drawnOn
    };
  }

  /* May the signed-in member's profile fill THIS order's form?
   * Dot's correction (Dec 31, 2026, 21:02 CST — Astra found it
   * live on the reading page too): on an order carrying someone
   * else's birth date, the member's birth time, place AND SIGN
   * filled the change-your-details form — the shown reading was
   * the order's own, but the mix bit on submit, and the
   * re-personalized reading came out built from two people's
   * details. The gate, one place:
   *   - The order carries a birth date: the profile may fill
   *     only when that date IS the member's own birthday.
   *   - The order names another person (a person on their
   *     mind): the member's details never fill it.
   *   - Otherwise (the member's own fresh order, nothing about
   *     another person in it): the profile may fill the blanks.
   * The order's own values always win either way — this gate
   * only decides whether the profile is offered at all. */
  function profileFillAllowed(record, pv) {
    if (!pv) return false;
    if (!pv.birthDate && !pv.birthTime && !pv.placeName && !pv.sign) return false;
    if (record && record.birthDate) {
      return !!pv.birthDate && record.birthDate === pv.birthDate;
    }
    if (record && record.person) return false;
    return true;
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
  var SIGN_WORK = {
    "Ptolemy": "Tetrabiblos, 2nd century",
    "Vettius Valens": "Anthologies, 2nd century",
    "Dorotheus of Sidon": "Verse manual, 1st century",
    "Manilius": "Astronomica, 1st century",
    "Abu Ma'shar": "Great Introduction, 9th century",
    "William Lilly": "Christian Astrology, 1647"
  };
  var SIGN_METHOD = {
    "Ptolemy": "Natural causes: temperament, element, benefic and malefic condition",
    "Vettius Valens": "Fate and lived cases: lot, profection, time-lords",
    "Dorotheus of Sidon": "Houses and elections: choosing the right moment to begin",
    "Manilius": "The woven cosmos: signs as fates in an ordered whole",
    "Abu Ma'shar": "Cycles and conjunctions: the long rhythm behind a day",
    "William Lilly": "Horary judgment: significators and a direct answer"
  };
  /* No sign and no birth date: the sign-based masters must not
   * silently read as Capricorn (the old default) — each one says
   * plainly what he is working from, which is nothing but the
   * question, and names what his method would need. */
  function noSignMasters(d) {
    var q = d.question || (d.focusLabel ? d.focusLabel.toLowerCase() : "your question");
    function entry(name, reading) {
      return { name: name, work: SIGN_WORK[name], source: SIGN_SOURCE[name],
        method: SIGN_METHOD[name], reading: reading };
    }
    return [
      entry("Ptolemy", "No sign and no birth date were given, so there is no temperament for Ptolemy to read. His method starts from the native's sign and the planets' natures; with neither supplied, the honest content of this reading is the limit itself. On " + q + ", nothing in his manner can be said until the reading is given a sign — or a birth date, for a computed chart."),
      entry("Vettius Valens", "Valens reads a nativity: lots, profections and time-lords cast from a birth chart and an age. This reading carries neither, so no allotment can be named and no timing promised in his manner. What his method asks for first is the birth date itself; until it is given, " + q + " stays unjudged here — deliberately, not by omission."),
      entry("Dorotheus of Sidon", "Dorotheus elects the hour to begin — but an election is chosen against a nativity and a question's own chart, and this reading holds neither a sign nor a birth date. His counsel at this limit is the discipline, not a date: do not begin " + q + " in haste, and give the reading a sign or a birth date before asking it for a beginning."),
      entry("Manilius", "Manilius weaves a life into the twelve places of a cast chart. With no sign and no birth date there is no thread placed in the weave for him to follow. His part of this reading is therefore the honest one: the pattern cannot be shown until the chart exists — a sign names the thread's colour, a birth date casts the whole cloth."),
      entry("Abu Ma'shar", "Abu Ma'shar reads a life inside the great cycles, judged from the nativity's own turning points. No sign and no birth date were given, so no cycle can honestly be said to govern " + q + ". His counsel survives the limit: judge a setback by the longer period once the period can actually be computed — and not before."),
      entry("William Lilly", "Lilly judges from a chart cast for the moment of the question; its houses appoint the significators, and a Sun sign alone appoints none. This reading has neither a question chart nor even a sign, so no significator can be named and no judgment given in his name. What his method requires is stated instead: a chart — of the question, or of the birth — before an answer.")
    ];
  }

  /* The article a word takes, by its first SOUND: "An Air sign",
     "An Earth sign", but "A Fire sign", "A Water sign". The Ptolemy
     line used to hard-code "An " before the element, which printed
     "An Fire sign" for every Fire and Water sign (Perplexity's
     phone test, Jan 1, 2027). */
  function articleFor(word) {
    return /^[aeiou]/i.test(String(word || "")) ? "An" : "A";
  }

  function signMasters(d) {
    var m = SIGN_META[d.sign] || null;
    if (!m) return noSignMasters(d);
    var who = d.person ? d.person : "you";
    var q = d.question || (d.focusLabel ? d.focusLabel.toLowerCase() : "your question");
    var other = d.otherSign ? SIGN_META[d.otherSign] : null;
    var pair = other ? " against " + other.name + " (" + other.element + ", ruled by " + other.ruler + ")" : "";
    return [
      { name:"Ptolemy", work:"Tetrabiblos, 2nd century", source: SIGN_SOURCE["Ptolemy"],
        method:"Natural causes: temperament, element, benefic and malefic condition",
        reading:"Ptolemy reads " + m.name + pair + " by nature first. " +
          articleFor(m.element) + " " + m.element +
          " sign ruled by " + m.ruler + " does not change its temperament because the week is hard: your gift is " +
          m.gift + ", and on " + q + " that gift is the instrument, not the obstacle. Where the matter resists, he would look for excess of the element — " +
          m.shadow + " — and counsel measure before force. For " + who + ", the natural reading is steady: work with the temperament you were given, correct its excess, and the outcome follows the cause." },
      { name:"Vettius Valens", source: SIGN_SOURCE["Vettius Valens"], work:"Anthologies, 2nd century",
        method:"Fate and lived cases: lot, profection, time-lords",
        reading:"Valens asks what the year has allotted, not what you wish it had. For " + m.name +
          " on " + q + ", he would weigh the lot before the longing: some doors are timed, and knocking early only bruises the hand. His cases teach the same lesson — " +
          m.gift + " pays out on the lot's schedule. If " + who +
          (who === "you" ? " feel" : " feels") +
          " delayed, Valens reads delay as allotment, not refusal, and tells you to keep accounts of what actually arrives rather than what was promised." },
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
        reading:"Lilly judges questions from a chart cast for the moment of asking: its houses appoint the significators, and a Sun sign alone appoints none. No chart was cast for this reading, so no significator can be named for " +
          who + " and no judgment of application or separation can honestly be given in his name — the limit is stated instead of dressed up as a judgment. What his method requires is a chart: of the question, or of the birth. His practical counsel survives the limit — ask once, clearly, put it in writing where it matters, and do not chase what is leaving; " +
          m.shadow + " is the middle swamp he forbids." }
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
    var m = SIGN_META[d.sign] || null;
    var q = d.question || (d.focusLabel ? d.focusLabel.toLowerCase() : "your question");
    if (!m) {
      return "Modern doctrine reads patterns, and a pattern needs something to read. No sign and no birth date were given for this reading, so there is no pattern to name — only the question itself: " +
        q + ". Add a sign, or a birth date for a computed chart, and the modern reading can point at the repeating move and the one honest change to test it against.";
    }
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
      /* No silent default sign (Astra's honesty standard, Dec 31,
       * 2026): a record with no sign used to be read as Capricorn
       * without saying so. signMasters now answers for the missing
       * sign plainly — each master states what he is working from
       * and what his method would need. */
      masters = signMasters(d);
    }
    var tarot = null;
    if (deps.Tarot) {
      var cardName = d.cardName, reversed = d.reversed;
      var savedCard = d.cardName;
      if (!cardName && deps.deck && deps.deck.length && deps.Tarot.pull) {
        var pulled = deps.Tarot.pull(deps.deck, today,
          (d.person || "") + "|" + (d.question || d.focus || d.sign));
        cardName = pulled.card.name; reversed = pulled.reversed;
      }
      if (cardName) {
        var tarotOpts = {
          reversed: reversed,
          question: d.question || d.focusLabel || "",
          person: d.person || (d.sign && SIGN_META[d.sign] ? SIGN_META[d.sign].name : ""),
          /* The eight masters read the card as DRAWN: a saved card
             speaks for its draw date (cardDate), not for the day the
             order was bought — the two dates are separate facts
             (Astra, Dec 31, 16:31). A card pulled here, in this
             build, is drawn today and dated today. */
          dayISO: (savedCard && d.cardDate) ? d.cardDate : today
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
      signName: d.sign && SIGN_META[d.sign] ? SIGN_META[d.sign].name : "",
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
  /* A hung /checkout fetch must not leave the buy button sitting on
   * "Opening secure checkout…" forever (in-app browsers can swallow
   * the request silently). After this long the attempt is aborted and
   * the rejection lands in the click handler's honest error path —
   * the visitor has not been charged and can simply try again. */
  var CHECKOUT_TIMEOUT_MS = 15000;
  function startCheckout(fetchImpl, timeoutMs) {
    var f = fetchImpl || (typeof fetch !== "undefined" ? fetch : null);
    if (!f) return Promise.reject(new Error("fetch unavailable"));
    var ms = typeof timeoutMs === "number" && timeoutMs > 0
      ? timeoutMs : CHECKOUT_TIMEOUT_MS;
    var controller = null;
    if (typeof AbortController !== "undefined") {
      try { controller = new AbortController(); } catch (e) { controller = null; }
    }
    /* No body/headers: a CORS-simple POST, no preflight needed. */
    var opts = { method: "POST" };
    if (controller) opts.signal = controller.signal;
    var timer = null;
    var timeout = new Promise(function (resolve, reject) {
      timer = setTimeout(function () {
        if (controller) { try { controller.abort(); } catch (e) {} }
        reject(new Error("checkout timed out"));
      }, ms);
    });
    var request = f(CHECKOUT_ENDPOINT, opts).then(function (res) {
      if (!res.ok) throw new Error("checkout " + res.status);
      return res.json();
    }).then(function (data) {
      if (!data || !/^https:\/\/checkout\.stripe\.com\//.test(data.url || "")) {
        throw new Error("checkout returned no Stripe URL");
      }
      return data.url;
    });
    /* Race, not just abort: a fetch that ignores the signal (or a
     * webview that never answers) still rejects on the timeout. */
    return Promise.race([request, timeout]).then(function (url) {
      clearTimeout(timer);
      return url;
    }, function (err) {
      clearTimeout(timer);
      throw err;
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
  /* The pre-payment summary (Astra's ask, relayed in Dot's list,
   * Dec 31, 2026): beside the checkout button the buyer sees —
   * and can edit — the sign, the question, the card, and which
   * birth details are missing, BEFORE paying. Two pure pieces:
   *
   * checkoutPreview(draft, gathered, edits): the record the order
   * will carry, as the summary shows it — the page gather wins
   * where it carries a value, the current draft otherwise, and
   * the summary's own edits last. Plus the missing-birth list,
   * computed from the same record: no birth date at all names
   * just that (a computed chart needs it); a date without a time
   * or a place names those.
   *
   * applySummaryEdits(record, edits): an edit the buyer made in
   * the summary IS what the order carries — applied over the
   * saved draft at checkout, blanks included (clearing the
   * question in the summary clears it in the order; the draft
   * merge's blank-skipping must not resurrect it). A changed card
   * is the buyer's own pick from that moment: its deck id is
   * recomputed by buildReading and its draw date is today. */
  var SUMMARY_FIELDS = ["sign", "focus", "focusLabel", "question", "person",
    "cardName", "reversed", "birthDate", "birthTime", "placeName"];
  function applySummaryEdits(record, edits) {
    var out = Object.assign({}, record || {});
    if (!edits) return out;
    ["sign", "focus", "question", "person", "cardName", "reversed"]
      .forEach(function (k) {
        if (Object.prototype.hasOwnProperty.call(edits, k)) out[k] = edits[k];
      });
    if (Object.prototype.hasOwnProperty.call(edits, "focus")) {
      out.focusLabel = FOCUS_LABEL[out.focus] || "";
    }
    if (Object.prototype.hasOwnProperty.call(edits, "cardName") &&
        edits.cardName !== (record && record.cardName)) {
      out.cardId = null;
      out.cardDate = todayStr();
    }
    /* The summary's birth boxes are the order's own birth profile,
       edited as one set: a birth edit records all three fields as
       they stood together in the summary, and they land together —
       a changed date never silently keeps a stale time or place
       from the record the way the old cross-form gather once mixed
       profiles. The place is the buyer's own text: text UNCHANGED
       from the record's keeps the record's resolved coordinates;
       NEW text is resolved against the place table (a preset in
       its own spelling, with its zone and coordinates; a gazetteer
       place carried as a custom place with its real coordinates
       and the offset its zone had on the birth date — the reading
       form's own route for such places); text that resolves to
       nothing keeps the buyer's words with NO coordinates, so the
       reading withholds the angles and asks rather than inventing
       a place. A time typed here is a known time; a cleared time
       is an unknown one. */
    var birthEdited = ["birthDate", "birthTime", "placeName"].some(
      function (k) { return Object.prototype.hasOwnProperty.call(edits, k); });
    if (birthEdited) {
      out.birthDate = edits.birthDate || "";
      out.birthTime = edits.birthTime || "";
      out.timeKnown = !!out.birthTime;
      var newPlace = edits.placeName || "";
      var oldPlace = (record && record.placeName) || "";
      out.placeName = newPlace;
      if (newPlace && newPlace !== oldPlace) {
        out.tz = ""; out.lat = null; out.lon = null; out.offsetHours = null;
        var Pl = placesApi();
        if (Pl) {
          var preset = typeof Pl.resolveByName === "function"
            ? Pl.resolveByName(newPlace) : null;
          if (preset) {
            out.placeName = preset.name;
            out.tz = preset.tz || "";
            out.lat = preset.lat; out.lon = preset.lon;
          } else if (typeof Pl.resolveTypedPlace === "function") {
            var typed = Pl.resolveTypedPlace(newPlace);
            if (typed) {
              out.placeName = "Custom place";
              out.lat = typed.lat; out.lon = typed.lon;
              var dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(out.birthDate || "");
              if (typed.tz && dm && typeof Pl.tzOffsetMs === "function") {
                try {
                  out.offsetHours = Math.round(Pl.tzOffsetMs(typed.tz,
                    new Date(Date.UTC(Number(dm[1]), Number(dm[2]) - 1,
                      Number(dm[3]), 12, 0))) / 36000) / 100;
                } catch (e) { out.offsetHours = null; }
              }
            }
          }
        }
      } else if (!newPlace) {
        out.tz = ""; out.lat = null; out.lon = null; out.offsetHours = null;
      }
    }
    return normalize(out);
  }
  function checkoutPreview(draft, gathered, edits) {
    var eff = {};
    SUMMARY_FIELDS.forEach(function (k) {
      var g = gathered ? gathered[k] : undefined;
      eff[k] = (g !== "" && g != null && g !== false)
        ? g : (draft ? draft[k] : undefined);
    });
    /* The order's coordinates ride along for display only (the
       summary's birthplace feedback, below): whether the shown
       place is a RESOLVED place — one with real coordinates — and
       what it is called in human words. A gazetteer pick lands on
       the record as the "Custom place" sentinel with its real
       coordinates; the buyer is shown the place's own name, never
       the sentinel. */
    ["tz", "lat", "lon", "offsetHours"].forEach(function (k) {
      var g = gathered ? gathered[k] : undefined;
      eff[k] = (g !== "" && g != null) ? g : (draft ? draft[k] : undefined);
    });
    /* The place text as the buyer wrote/chose it, before
       applySummaryEdits folds a gazetteer pick into the record's
       "Custom place" sentinel — the display name is resolved
       from this text. The summary's own edit wins, as it does
       in the record itself. */
    var rawPlace = (edits &&
      Object.prototype.hasOwnProperty.call(edits, "placeName"))
      ? (edits.placeName || "") : (eff.placeName || "");
    eff = applySummaryEdits(eff, edits);
    var missing = [];
    if (!eff.birthDate) missing.push("birth date");
    else {
      if (!eff.birthTime) missing.push("birth time");
      if (!eff.placeName) missing.push("birthplace");
    }
    var Pl = placesApi();
    var typedPlace = (eff.placeName === "Custom place" && rawPlace &&
      rawPlace !== "Custom place" && Pl &&
      typeof Pl.resolveTypedPlace === "function")
      ? Pl.resolveTypedPlace(rawPlace) : null;
    var placeDisplay = !eff.placeName ? ""
      : (eff.placeName === "Custom place"
        ? (typedPlace ? typedPlace.name
          : (rawPlace && rawPlace !== "Custom place" ? rawPlace : "Custom place"))
        : eff.placeName);
    var placeResolved = !!eff.placeName &&
      ((eff.lat != null && eff.lon != null) || !!typedPlace ||
        !!(Pl && typeof Pl.resolveTypedPlace === "function" &&
          Pl.resolveTypedPlace(eff.placeName)));
    return {
      sign: eff.sign || "", signName: eff.sign && SIGN_META[eff.sign]
        ? SIGN_META[eff.sign].name : "",
      focus: eff.focus || "", focusLabel: eff.focusLabel || "",
      question: eff.question || "", person: eff.person || "",
      cardName: eff.cardName || "", reversed: !!eff.reversed,
      birthDate: eff.birthDate || "", birthTime: eff.birthTime || "",
      placeName: eff.placeName || "", placeDisplay: placeDisplay,
      placeResolved: placeResolved, missingBirth: missing
    };
  }

  function trackStage(name) {
    try {
      if (typeof window !== "undefined" && window.FateAnalytics) {
        window.FateAnalytics.event(name);
      }
    } catch (e) { /* analytics never blocks checkout */ }
  }
  function checkoutNoteEl(el) {
    var host = el.parentNode;
    var note = host && host.querySelector("[data-checkout-status]");
    if (!note && host) {
      note = document.createElement("p");
      note.className = "tiny";
      note.setAttribute("data-checkout-status", "");
      note.setAttribute("aria-live", "polite");
      host.appendChild(note);
    }
    return note || null;
  }
  function checkoutStatus(el, msg) {
    var note = checkoutNoteEl(el);
    if (note) note.textContent = msg;
  }
  var CHECKOUT_BUSY_LABEL = "Opening secure checkout\u2026";
  /* If location.assign is swallowed (Instagram/Facebook in-app
   * browsers do this to script-driven navigation), the page is still
   * here seconds later with a dead-looking button. After this delay
   * we restore the button and offer a plain tappable link instead —
   * a real user gesture is a top-level navigation webviews honor.
   * Tests may shrink the delay via window.FATE_CHECKOUT_NAV_MS. */
  var CHECKOUT_NAV_FALLBACK_MS = 3000;
  function checkoutNavFallbackMs() {
    if (typeof window !== "undefined" &&
        typeof window.FATE_CHECKOUT_NAV_MS === "number" &&
        window.FATE_CHECKOUT_NAV_MS > 0) return window.FATE_CHECKOUT_NAV_MS;
    return CHECKOUT_NAV_FALLBACK_MS;
  }
  function showCheckoutFallback(el, url) {
    var note = checkoutNoteEl(el);
    if (!note) return;
    /* Setting textContent first drops any earlier fallback link. */
    note.textContent = "Still here? Your secure checkout is ready \u2014 " +
      "you have not been charged. ";
    var link = document.createElement("a");
    link.href = url;
    link.textContent = "Tap to continue to secure checkout";
    link.setAttribute("data-checkout-fallback", "");
    note.appendChild(link);
  }
  function restoreCheckoutButton(el, label) {
    el.disabled = false;
    if (el.removeAttribute) el.removeAttribute("aria-busy");
    el.textContent = label;
  }
  /* A page preserved by an in-app browser (tab restore, back/forward
   * cache) can come back frozen mid-attempt: button disabled on the
   * busy label, status line stale. On load and on every pageshow,
   * heal any button found in that state — restore the label it had
   * before the attempt (recorded in data-checkout-label at click
   * time; healthy buttons get theirs recorded here), re-enable it,
   * and clear the status line. */
  function resetStuckCheckoutButtons() {
    if (typeof document === "undefined" || !document.querySelectorAll) return;
    var btns = document.querySelectorAll("[data-checkout-interest]");
    Array.prototype.forEach.call(btns, function (el) {
      if (!el.getAttribute || !el.setAttribute) return;
      var busy = el.getAttribute("aria-busy") === "true";
      var stuckText = String(el.textContent || "").replace(/\s+/g, " ").trim() ===
        CHECKOUT_BUSY_LABEL;
      if (!busy && !stuckText) {
        if (!el.getAttribute("data-checkout-label") && el.textContent) {
          el.setAttribute("data-checkout-label", el.textContent);
        }
        return;
      }
      var label = el.getAttribute("data-checkout-label");
      if (!label) {
        label = String(el.className || "").indexOf("link-btn") >= 0
          ? "Get it via Stripe checkout"
          : "Get the Council of Masters \u2014 $4.99";
      }
      restoreCheckoutButton(el, label);
      checkoutStatus(el, "");
    });
  }
  /* Idempotent checkout (Astra, Dec 31, 2026, 16:31): the Stripe
   * URL already obtained for the CURRENT order in this page. If the
   * navigation to it was swallowed and the visitor taps the buy
   * button again, the same URL is re-offered — one order never
   * mints a second checkout session through a retry. Cleared on
   * pagehide: once the page actually leaves, the session is spent
   * and a later tap is a new purchase. (True server-side
   * idempotency would need the verify Worker's /checkout to accept
   * a key; the Worker is untouched, so this is the client half.) */
  var pendingCheckout = null;

  /* The summary's edits, held from the buyer's own hand in the
   * summary boxes (see checkoutPreview): applied over the saved
   * draft in the click handler below, so what the summary shows
   * at tap time is what the order carries. */
  var summaryEdits = {};
  function summaryDeckNames() {
    try {
      var deck = typeof TAROT_DECK !== "undefined" ? TAROT_DECK : null;
      if (!deck || !deck.length) return [];
      return deck.map(function (c) { return c && c.name; })
        .filter(function (n) { return !!n; });
    } catch (e) { return []; }
  }
  /* The summary's birth-details line, from the same preview the
     summary renders. Factored out because the line is also
     refreshed in place when the buyer types in the summary's own
     birth boxes (below) — the inputs being typed in are never
     re-rendered under the buyer's hand, but the line must keep
     its promise and update. */
  function birthLineText(pv) {
    var place = pv.placeDisplay || pv.placeName || "";
    if (pv.birthDate) {
      return "Birth details: date " + pv.birthDate +
        (pv.birthTime ? " · time " + pv.birthTime : "") +
        (place ? " · " + place : "") +
        (pv.missingBirth.length
          ? " — missing: " + pv.missingBirth.join(", ") + "."
          : " — all given.");
    }
    /* No birth date yet — but a place already given is a fact the
       line must carry, not erase (Mosaic's recording, Jan 1, 2027,
       23:01 CST: he typed a place and the line went on saying
       "none given"). A RESOLVED place is acknowledged as given,
       with the date still named missing; text that resolves to
       nothing is acknowledged as written, with the honesty that
       the reading will ask rather than guess from it. */
    if (place && pv.placeResolved) {
      return "Birth details: place " + place + " given — missing: birth date. " +
        "Without it the reading works from your sign alone; add your birth " +
        "date in the box just above for a computed chart, and this line " +
        "updates as you fill it in.";
    }
    if (place) {
      return "Birth details: " + place + " written in — but that is not a " +
        "place on the list, so the reading will ask rather than guess a " +
        "place from it. Missing: birth date — add it in the box just above " +
        "for a computed chart, and this line updates as you fill it in.";
    }
    return "Birth details: none given — missing: birth date. Without it the " +
      "reading works from your sign alone; add your birth date in the " +
      "box just above for a computed chart — birth time and birthplace " +
      "deepen it, and this line updates as you fill them in.";
  }
  /* The summary birthplace field's own resolution note — the same
     speaking-back the birth forms give (wireBirthplace), in the
     order box's terms: a resolved place is named as the place the
     reading will use; unmatched text is told plainly that it is
     not on the list and the reading will ask rather than guess. */
  function placeNoteText(pv) {
    var place = pv.placeDisplay || pv.placeName || "";
    if (!place) return "";
    return pv.placeResolved
      ? "Chart place: " + place + " — the reading will use this place."
      : "Not a place on the list — your words stay on the order, but the " +
        "reading will ask rather than guess a place from them. If yours " +
        "appears in the suggestions as you type, pick it there.";
  }
  /* The order summary's birthplace field, wired like the birth
   * forms' (Mosaic's recording, Jan 1, 2027, 23:01 CST: he typed
   * "San", then "Bis", in the summary's Birthplace box and got
   * silence — no suggestions, no acknowledgement; "the locations
   * weren't updated"). wireBirthplace could not serve here: it
   * finds its field by id in static markup, while the summary is
   * re-rendered from innerHTML and its fields are found by
   * data-sum — and a page can hold more than one summary. So the
   * same behavior is wired per element: the gazetteer's
   * suggestions as the buyer types, a resolution note under the
   * field, and the birth set recorded + the birth line refreshed
   * on every keystroke, not only on blur. Selection fires on
   * mousedown AND click (tap; keyboard Enter/Space on a focused
   * suggestion fires click) — pick() is idempotent when both
   * land. */
  function wireSummaryBirthplace(host, input, recordBirthEdits) {
    var box = typeof host.querySelector === "function"
      ? host.querySelector("[data-sum-place-box]") : null;
    var noteEl = typeof host.querySelector === "function"
      ? host.querySelector("[data-sum-place-note]") : null;
    function refreshNote() {
      if (!noteEl) return;
      noteEl.textContent = placeNoteText(
        checkoutPreview(load(), gatherFromPage(), summaryEdits));
    }
    var current = [];
    function hide() { if (box) box.hidden = true; }
    function pick(p) {
      if (!p) return;
      input.value = p.name;
      if (recordBirthEdits) recordBirthEdits();
      refreshNote();
      hide();
    }
    function render() {
      if (!box) return;
      var P = placesApi();
      var v = String(input.value || "").trim();
      if (!v || !P || typeof P.searchPlaces !== "function") { hide(); return; }
      current = P.searchPlaces(v, 8);
      if (!current.length) { hide(); return; }
      box.innerHTML = current.map(function (p, i) {
        return '<button type="button" data-place="' + i + '">' + esc(p.name) + "</button>";
      }).join("") + '<p class="tiny place-credit">Place data © GeoNames (CC BY 4.0)</p>';
      box.hidden = false;
      Array.prototype.forEach.call(box.querySelectorAll("[data-place]"), function (b) {
        function choose(ev) {
          if (ev && ev.preventDefault) ev.preventDefault();
          pick(current[Number(b.getAttribute("data-place"))]);
        }
        b.addEventListener("mousedown", choose);
        b.addEventListener("click", choose);
      });
    }
    var timer = null;
    input.addEventListener("input", function () {
      if (recordBirthEdits) recordBirthEdits();
      refreshNote();
      if (timer) clearTimeout(timer);
      timer = setTimeout(render, 120);
    });
    input.addEventListener("focus", function () {
      var P = placesApi();
      if (P && typeof P.ensureGazetteer === "function") {
        P.ensureGazetteer().then(function () { refreshNote(); render(); });
      }
      render();
    });
    input.addEventListener("blur", function () { setTimeout(hide, 150); });
  }
  function renderCheckoutSummaries(exceptHost) {
    if (typeof document === "undefined" || !document.querySelectorAll) return;
    var hosts = document.querySelectorAll("[data-checkout-summary]");
    if (!hosts.length) return;
    var pv = checkoutPreview(load(), gatherFromPage(), summaryEdits);
    /* Fresh-form honesty (Mosaic's phone test, Jan 1, 2027, 19:39
       CST): the summary's sign select opened on "Not set" and the
       topic select had NO empty option at all, so its first entry —
       "The person on my mind" — sat in the box looking chosen, and
       a saved draft's Aries beside it read as a default. A visitor
       who has chosen nothing must SEE nothing chosen: both selects
       open on an empty placeholder, marked selected exactly while
       the preview carries no value. A real value — the visitor's
       own pick, a saved draft, a signed-in prefill — still selects
       its own option as before. */
    var signOpts = '<option value=""' + (pv.sign ? "" : " selected") +
      '>Choose your sign</option>' + SIGNS.map(function (s) {
      return '<option value="' + s + '"' + (pv.sign === s ? " selected" : "") + '>' +
        SIGN_META[s].name + '</option>';
    }).join("");
    var focusOpts = '<option value=""' + (pv.focus ? "" : " selected") +
      '>What is this about?</option>' + Object.keys(FOCUS_LABEL).map(function (f) {
      return '<option value="' + f + '"' + (pv.focus === f ? " selected" : "") + '>' +
        FOCUS_LABEL[f] + '</option>';
    }).join("");
    var cardOpts = '<option value="">Drawn for me when the reading opens</option>' +
      summaryDeckNames().map(function (n) {
        return '<option value="' + esc(n) + '"' +
          (pv.cardName === n ? " selected" : "") + '>' + esc(n) + '</option>';
      }).join("");
    var birthLine = birthLineText(pv);
    /* The order box's OWN birth boxes (Mosaic's phone catch,
       Jan 1, 2027, 20:27 CST): the refusal and this summary used
       to direct the buyer to "the chart form above" — a different
       feature's form — while the order box itself held no birth
       input at all, so a visitor standing at the button (the
       #pricing path) had no birthday input to calculate with.
       The summary now carries the fields itself, wired into the
       same per-order draft the summary already reads: the date
       is a real date input but optional to give, time and place
       optional, and the place box starts EMPTY with a placeholder
       whenever the order carries none — never a preset city,
       never Fargo. Values the preview already carries (the
       buyer's own typing, a saved draft, the page gather, a
       signed-in member's own details by way of the forms) show
       here as the order's own, changeable in place. */
    var html =
      '<div class="checkout-summary"><p class="verdict-label">Before you pay — what this order carries</p>' +
      '<label>Your sign <select data-sum="sign">' + signOpts + '</select></label>' +
      '<label>What it is about <select data-sum="focus">' + focusOpts + '</select></label>' +
      '<label>Your question <input type="text" data-sum="question" maxlength="300" value="' +
        esc(pv.question) + '" placeholder="In your own words (optional)"></label>' +
      '<label>Person on your mind <input type="text" data-sum="person" maxlength="80" value="' +
        esc(pv.person) + '" placeholder="(optional)"></label>' +
      '<label>Your card <select data-sum="cardName">' + cardOpts + '</select></label>' +
      '<label><input type="checkbox" data-sum="reversed"' + (pv.reversed ? " checked" : "") +
        (pv.cardName ? "" : " disabled") + '> Card reversed</label>' +
      '<label>Your birth date (optional — for your computed chart) <input type="date" data-sum="birthDate" value="' +
        esc(pv.birthDate) + '"></label>' +
      '<label>Birth time (optional) <input type="time" data-sum="birthTime" value="' +
        esc(pv.birthTime) + '"></label>' +
      '<label>Birthplace (optional) <input type="text" data-sum="placeName" maxlength="80" value="' +
        esc(pv.placeDisplay || pv.placeName) + '" placeholder="City, region — e.g. Chicago, IL"></label>' +
      '<div class="place-suggest" data-sum-place-box hidden></div>' +
      '<p class="tiny" data-sum-place-note>' + esc(placeNoteText(pv)) + '</p>' +
      '<p class="tiny" data-sum-birth-line>' + esc(birthLine) + '</p>' +
      '<p class="tiny">Edits here are what the reading is built from — check them before the button.</p></div>';
    Array.prototype.forEach.call(hosts, function (host) {
      if (host === exceptHost) return;
      host.innerHTML = html;
      var inputs = host.querySelectorAll("[data-sum]");
      /* A birth profile is ONE set — the draft merge's own atomic
         rule — so an edit to any birth box records all three as
         they stand together in THIS summary: what the buyer sees
         together is what the order carries together, never a date
         from here wearing a time or place silently inherited from
         elsewhere. This box's birth line is refreshed in place
         (its inputs are never re-rendered mid-typing); the OTHER
         boxes re-render as usual. Shared by the change handler
         and the birthplace field's live wiring below. */
      function recordBirthEdits() {
        Array.prototype.forEach.call(inputs, function (el2) {
          var k2 = el2.getAttribute("data-sum");
          if (k2 === "birthDate" || k2 === "birthTime" ||
              k2 === "placeName") summaryEdits[k2] = el2.value;
        });
        var line = host.querySelector("[data-sum-birth-line]");
        if (line) {
          line.textContent = birthLineText(
            checkoutPreview(load(), gatherFromPage(), summaryEdits));
        }
      }
      Array.prototype.forEach.call(inputs, function (input) {
        input.addEventListener("change", function () {
          var k = input.getAttribute("data-sum");
          if (k === "birthDate" || k === "birthTime" || k === "placeName") {
            recordBirthEdits();
          } else {
            summaryEdits[k] = input.type === "checkbox" ? !!input.checked : input.value;
          }
          renderCheckoutSummaries(host);
        });
        if (input.getAttribute("data-sum") === "placeName") {
          wireSummaryBirthplace(host, input, recordBirthEdits);
        }
      });
    });
  }

  /* Checkout validation (Perplexity's phone test, Jan 1, 2027):
     signed out with no sign, no question and no birth date, the
     checkout button still opened the live Stripe page — an empty
     order, $4.99 for a reading with nothing in it. The reading's
     inputs, as designed: a sign (the sign-based reading) or a
     birth date (the chart-based reading); a question rides with
     either, and birth time/place deepen the chart when given.
     A draft carrying neither a sign nor a birth date has no
     subject the masters can read, so checkout stops here, says
     what is missing, and charges nothing. Returns "" when the
     order may proceed. */
  function checkoutBlockReason(d) {
    /* Judge the NORMALIZED record, never the raw input: a raw
       "1990-02-31" is not a birth date (Astra residual, Jan 1). */
    var n = d ? normalize(d) : null;
    if (n && (n.sign || n.birthDate)) return "";
    return "Nothing to read yet: this order carries no sign and no birth " +
      "details, and the masters read a person, not a blank. Pick your sign " +
      "or add your birth date in the summary beside this button — it " +
      "shows what the order carries — then tap again. " +
      "You have not been charged.";
  }

  function initCheckout() {
    if (typeof document === "undefined") return;
    resetStuckCheckoutButtons();
    renderCheckoutSummaries();
    if (document.addEventListener) {
      /* The gather changes as the page's own forms change — keep
       * the summary beside the button honest about what the order
       * will carry. Changes inside a summary box re-render the
       * OTHER boxes only (the wiring above), never the one being
       * edited. */
      document.addEventListener("change", function (ev) {
        var t = ev.target;
        if (t && t.closest && t.closest("[data-checkout-summary]")) return;
        renderCheckoutSummaries();
      });
    }
    if (typeof window !== "undefined" && window.addEventListener) {
      window.addEventListener("pageshow", resetStuckCheckoutButtons);
      window.addEventListener("pagehide", function () {
        pendingCheckout = null;
      });
    }
    if (document.addEventListener) {
      document.addEventListener("pageshow", resetStuckCheckoutButtons);
    }
    document.addEventListener("click", function (ev) {
      var el = ev.target && ev.target.closest &&
        ev.target.closest("[data-checkout-interest]");
      if (!el || el.disabled || el.getAttribute("aria-busy") === "true") return;
      ev.preventDefault();
      /* Retry or new purchase — decided BEFORE the save (Astra's
         retest, Dec 31, 2026, 17:32 CST). This tap is a retry of
         the SAME checkout attempt only while this page still holds
         that attempt's Stripe URL for the sealed draft in front of
         us: pendingCheckout, set when the URL arrived and cleared
         on pagehide. Anything else — a sealed order left by an
         earlier attempt, a page restored from the back/forward
         cache — is a NEW purchase, and its save must not merge
         into the sealed order: it starts the new order's own draft
         from the gather alone. The first build inferred "retry"
         from the visit alone, so a direct checkout click after an
         order reused the old draft's identity (and, for sign-only
         or same-DOB gathers, its whole subject). */
      var storedBefore = load();
      var retryAttempt = !!(pendingCheckout && storedBefore &&
        storedBefore.draftOrdered && pendingCheckout.draftId &&
        storedBefore.draftId === pendingCheckout.draftId);
      /* Save BEFORE leaving for Stripe, so reading.html can
         personalize. This save is the checkout ENTRY: it seals the
         current draft as this order (draft identity — see save()).
         Only the identified retry resumes the sealed order. */
      var savedDraft = save(gatherFromPage(), retryAttempt
        ? { checkout: true, resumeOrder: true }
        : { checkout: true });
      /* The pre-payment summary's edits are the buyer's last word
       * before paying (Astra's ask): applied over the sealed
       * draft, identity intact, and written back to the draft's
       * own key — so the snapshot bound to the Stripe session
       * below, and the reading built from it, carry exactly what
       * the summary showed. */
      if (savedDraft && Object.keys(summaryEdits).length) {
        savedDraft = applySummaryEdits(savedDraft, summaryEdits);
        var sBack = storage();
        if (sBack) {
          try { sBack.setItem(KEY, JSON.stringify(savedDraft)); } catch (e) {}
        }
      } else if (!savedDraft && Object.keys(summaryEdits).length) {
        /* The order box ALONE (Mosaic's path to #pricing, Jan 1,
           2027): the page gather carried nothing and no draft was
           open, so the save above had nothing to seal and returned
           null — and until now the summary's edits were dropped
           with it, so even a sign picked in the summary itself met
           the "Nothing to read yet" refusal while the buyer was
           looking at their own pick. The summary's edits ARE an
           order: when they carry data, seal them as this order's
           own draft through save() itself, so the draft identity
           is born the same way as every other order's. */
        var editedOnly = applySummaryEdits({}, summaryEdits);
        if (hasData(editedOnly)) {
          savedDraft = save(editedOnly, { checkout: true });
        }
      }
      if (!retryAttempt) {
        /* A new purchase spends any earlier attempt's URL: it can
           never be re-offered against the new order's draft. */
        pendingCheckout = null;
      } else if (pendingCheckout.sessionId) {
        /* The resumed order's snapshot follows its latest details —
           the buyer may have corrected the form before re-tapping. */
        saveOrderSnapshot(pendingCheckout.sessionId, savedDraft);
      }
      /* Validation gate (see checkoutBlockReason): an order with
         no sign and no birth date never reaches Stripe. The draft
         save above is harmless here — an empty gather saves
         nothing at all, and a question-only draft stays on the
         device as the visitor's own work-in-progress. */
      var blockReason = checkoutBlockReason(savedDraft);
      if (blockReason) {
        checkoutStatus(el, blockReason);
        return;
      }
      trackStage("paid_offer_click");
      trackStage("checkout_start");
      var label = el.textContent;
      /* Recorded so a page frozen mid-attempt can restore it later. */
      if (el.setAttribute) el.setAttribute("data-checkout-label", label);
      /* Same order, URL already in hand (an earlier tap in this
         page obtained it and the navigation was swallowed): re-offer
         that URL instead of minting a second session. */
      if (pendingCheckout && savedDraft && savedDraft.draftId &&
          pendingCheckout.draftId === savedDraft.draftId) {
        checkoutStatus(el, "");
        showCheckoutFallback(el, pendingCheckout.url);
        return;
      }
      el.disabled = true;
      el.setAttribute("aria-busy", "true");
      el.textContent = CHECKOUT_BUSY_LABEL;
      checkoutStatus(el, "");
      startCheckout().then(function (url) {
        pendingCheckout = {
          draftId: savedDraft && savedDraft.draftId, url: url,
          sessionId: sessionIdFromUrl(url)
        };
        /* Bind this order's snapshot to its Stripe session the
           moment the session exists: the success redirect lands on
           reading.html?session_id=<this session>, and that page
           renders THIS record — never whatever draft the device
           holds by then. */
        if (pendingCheckout.sessionId) {
          saveOrderSnapshot(pendingCheckout.sessionId, savedDraft);
        }
        var gone = false;
        function markGone() { gone = true; }
        if (typeof window !== "undefined" && window.addEventListener) {
          window.addEventListener("pagehide", markGone);
          window.addEventListener("beforeunload", markGone);
        }
        window.location.assign(url);
        setTimeout(function () {
          if (gone) return;
          /* Still here: the navigation was swallowed. Give the
           * visitor a real link to tap and their button back. */
          restoreCheckoutButton(el, label);
          showCheckoutFallback(el, url);
        }, checkoutNavFallbackMs());
      }).catch(function () {
        restoreCheckoutButton(el, label);
        checkoutStatus(el, "Checkout could not open just now \u2014 you have not been charged. " +
          "Please try again in a moment, or email fatedailyapp@gmail.com and we will help.");
      });
    }, true);
  }

  var MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function humanDate(iso) {
    var p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (!p) return "";
    var month = Number(p[2]);
    if (month < 1 || month > 12) return "";
    return MONTHS_SHORT[month - 1] + " " + Number(p[3]) + ", " + p[1];
  }
  /* Saved-details disclosure (Mosaic, Dec 31, 2026): after his test
   * purchase verified, the reading page silently regenerated a reading
   * from details saved on his phone the day before — Aries, "the person
   * on my mind", a card dated Dec 30 — and he had to ask three times
   * who was being read. The fresh-device branch already explains
   * itself ("Your saved details were not on this device…"); the saved
   * branch must too. Built ONLY from the record's own fields: a field
   * that is absent is omitted, never invented — in particular the
   * card-drawn date is named only when the record carries both a card
   * and the date it was drawn. The draw date and the reading/purchase
   * date are separate facts (Astra, Dec 31, 16:31): the draw is
   * labeled from cardDate — records saved before the split carry
   * only `date`, which their draw stamped, so it stands in — and
   * when the record carries BOTH dates and they differ, the reading
   * date is labeled too. Plain text; renderReading escapes it. */
  function savedDisclosure(input) {
    var d = normalize(input || {});
    var parts = [];
    if (d.sign && SIGN_META[d.sign]) parts.push(SIGN_META[d.sign].name);
    var about = d.focusLabel || d.question || "";
    if (about) parts.push(about);
    if (d.person) parts.push("re: " + d.person);
    var drawDate = d.cardName ? (d.cardDate || d.date) : "";
    if (drawDate) {
      var when = humanDate(drawDate);
      if (when) parts.push("card drawn " + when);
      if (d.cardDate && d.date && d.date !== drawDate) {
        var readWhen = humanDate(d.date);
        if (readWhen) parts.push("reading dated " + readWhen);
      }
    }
    var head = "Built from details saved on this device";
    if (parts.length) head += " — " + parts.join(" · ");
    return head + ". Not you, or not now? " +
      "Change your details below and the masters re-read it.";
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
  function renderReading(el, r, disclosure) {
    var d = r.data;
    var subject = [r.signName, d.focusLabel, d.person ? "re: " + d.person : ""]
      .filter(Boolean).join(" · ");
    var html = (disclosure
      ? '<p class="notice saved-disclosure">' + esc(disclosure) + '</p>'
      : "") +
      '<p class="eyebrow">Your personalized Council of Masters reading' +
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
      'Questions or a duplicate charge: <a href="mailto:fatedailyapp@gmail.com">fatedailyapp@gmail.com</a>.</p>';
    el.innerHTML = html;
  }

  /* ---- Accounts: save this reading (ACCOUNTS-BUILD.md) ----
   * After a VERIFIED reading renders, the buyer is offered an account
   * save: the reading then belongs to their member account (the
   * forum's identity system, served by fate-daily-services under
   * /account), not only to this browser — openable on any device.
   * Guest checkout is untouched: this is an offer made after payment,
   * never a gate before it. The session is the Worker's HttpOnly
   * cookie (shared with circle.js's door — one account, every page),
   * so no token is ever held by this page. Creating the account is
   * the forum's flow: the age group alone first, then handle + date
   * of birth, then the email for the code. While the services
   * Worker's email key (FORUM_MAIL)
   * is unbound, the Worker's code route answers 501 and this panel
   * says accounts are not open yet — it fakes nothing. */
  var SERVICES_URL = "https://fate-daily-services.fatedailyapp.workers.dev";
  /* Which door to the services Worker: on fatedaily.app itself,
   * the Worker also answers same-site under /api (a first-party
   * route), and that door is preferred — WebKit blocks the
   * cross-site workers.dev cookie on iPhones, so a session started
   * there cannot survive there. The probe is the side-effect-free
   * status check: a JSON answer means the first-party door is
   * live; a 404 (the static host answering instead) or any failure
   * falls back to the workers.dev origin. Probed once per page. */
  var resolvedBase = null;
  function apiBase() {
    if (resolvedBase) return resolvedBase;
    resolvedBase = Promise.resolve(SERVICES_URL);
    try {
      if (typeof location !== "undefined" && /(^|\.)fatedaily\.app$/.test(location.hostname)) {
        resolvedBase = fetch("/api/account/auth/status", { method: "GET" })
          .then(function (r) {
            var ct = r.headers.get("content-type") || "";
            return (r.status !== 404 && ct.indexOf("application/json") >= 0) ? "/api" : SERVICES_URL;
          })
          .catch(function () { return SERVICES_URL; });
      }
    } catch (e) { resolvedBase = Promise.resolve(SERVICES_URL); }
    return resolvedBase;
  }
  function accountCall(path, opts) {
    opts = opts || {};
    return apiBase().then(function (base) {
      return fetch(base + path, {
        method: opts.method || "GET",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: opts.body ? JSON.stringify(opts.body) : undefined
      });
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        return { status: res.status, data: data };
      });
    });
  }
  function initAccountSave(host, sessionId, record) {
    if (!host || typeof fetch === "undefined") return;
    var state = { email: "", member: null, profile: null, saved: false, agePass: null };
    function note(msg) {
      var n = document.getElementById("acct-note");
      if (n) n.textContent = msg || "";
    }
    /* A "Myself" reading may fill an UNSET account profile with its
       birth details (session.js holds the rule and the lock: a set
       birthday never changes, another person's reading never
       writes). Best-effort and quiet on failure — the profile is a
       memory aid, never a gate on the reading. */
    function maybeWriteBack() {
      var FS = pageGlobal("FateSession");
      if (!FS || !FS.fillProfileFromReading) return;
      FS.fillProfileFromReading(record).then(function (res) {
        if (res && res.updated) {
          note("This reading's birth details now stand in your account profile — " +
            "your birthday was not set there before. See it under Account.");
        }
      }).catch(function () {});
    }
    /* Signed in, the reading saves ITSELF (Mosaic's ruling, Dec 31,
       2026, 19:34 CST: one login carries memory through the app) —
       no tap asked, and the panel says so plainly. The Worker
       re-verifies the payment before storing, and re-saving the
       same session refreshes the one saved copy. If the automatic
       save does not go through, the panel falls back to the manual
       button rather than pretend. */
    function renderSignedIn() {
      var m = state.member || {};
      host.innerHTML =
        '<div class="doctrine-box"><p class="verdict-label">Your account</p>' +
        '<p class="muted">Signed in as ' + esc(m.handle || "member") + '.</p>' +
        '<p id="acct-save-state">Saving this reading to your account…</p>' +
        '<p class="tiny" id="acct-note" aria-live="polite"></p></div>';
      maybeWriteBack();
      accountCall("/account/readings", {
        method: "POST",
        body: { session_id: sessionId, record: record }
      }).then(function (r) {
        if (r.data && r.data.saved) {
          state.saved = true;
          var kept = document.getElementById("acct-note");
          host.innerHTML =
            '<div class="doctrine-box"><p class="verdict-label">Your account</p>' +
            '<p class="muted">Signed in as ' + esc(m.handle || "member") + '.</p>' +
            '<p id="acct-save-state">' + (r.data.already
              ? 'Saved to your account — the copy under <a href="account.html">Account</a> ' +
                'now matches this reading; delete it there any time.'
              : 'Saved to your account — find it under <a href="account.html">Account</a>, ' +
                'delete it there any time.') + '</p>' +
            '<p class="tiny" id="acct-note" aria-live="polite">' +
            esc(kept ? kept.textContent : "") + '</p></div>';
        } else {
          renderManualSave((r.data && r.data.error) ||
            "That save did not go through — the reading is still on this page.");
        }
      }).catch(function () {
        renderManualSave("Could not reach your account just now — the reading is still on this page.");
      });
    }
    /* The manual save, kept for exactly one case: the automatic
       save failed and the member retries by hand. */
    function renderManualSave(reason) {
      var m = state.member || {};
      host.innerHTML =
        '<div class="doctrine-box"><p class="verdict-label">Your account</p>' +
        '<p class="muted">Signed in as ' + esc(m.handle || "member") +
        '. Save this reading to your account and it opens on any device from ' +
        '<a href="account.html">Account</a> — not only in this browser.</p>' +
        '<p><button type="button" class="btn btn-gold" id="acct-save"' +
        (state.saved ? " disabled" : "") + '>' +
        (state.saved ? "Saved to your account" : "Save this reading to your account") +
        '</button></p>' +
        '<p class="tiny" id="acct-note" aria-live="polite"></p></div>';
      note(reason || "");
      var btn = document.getElementById("acct-save");
      if (btn) btn.addEventListener("click", function () {
        btn.disabled = true;
        note("Saving…");
        accountCall("/account/readings", {
          method: "POST",
          body: { session_id: sessionId, record: record }
        }).then(function (r) {
          if (r.data && r.data.saved) {
            state.saved = true;
            btn.textContent = "Saved to your account";
            note(r.data.already
              ? "Updated — the saved copy under Account now matches this reading."
              : "Saved — find it under Account, on any device.");
          } else {
            btn.disabled = false;
            note((r.data && r.data.error) ||
              "That save did not go through — the reading is still on this page.");
          }
        }).catch(function () {
          btn.disabled = false;
          note("Could not reach your account just now — the reading is still on this page.");
        });
      });
    }
    /* The two signed-out flows keep COMPLETELY separate state —
     * the same separation account.js carries, and for the same
     * reason (item 14a, Astra's reproduction, Dec 31, 2026,
     * 22:17 CST): this panel used to run both flows through ONE
     * email box and one shared state, so a pending creation grant
     * rode along on whatever code request the box sent next —
     * including a sign-in attempt under a different email. Now:
     * the sign-in box's request NEVER carries a grant, each flow
     * verifies against its OWN email, the create flow's email
     * step lives inside the create box, and switching flows hides
     * and resets the other box and clears its state; a late
     * answer for an abandoned flow is ignored (panelEpoch). */
    var panelSignup = { grant: null, agePass: null, email: "" };
    var panelLogin = { email: "" };
    var panelEpoch = 0;
    var panelFlow = "login";
    function clearPanelSignup() { panelSignup.grant = null; panelSignup.agePass = null; panelSignup.email = ""; }
    function clearPanelLogin() { panelLogin.email = ""; }
    function panelNote(id, msg) {
      var n = document.getElementById(id);
      if (n) n.textContent = msg || "";
    }
    function resetPanelBlocks(which) {
      if (which === "signup") {
        var ab = document.getElementById("acct-age-block");
        var pb = document.getElementById("acct-profile-block");
        var eb = document.getElementById("acct-email-block");
        var s2 = document.getElementById("acct-su-step2");
        if (ab) ab.hidden = false;
        if (pb) pb.hidden = true;
        if (eb) eb.hidden = true;
        if (s2) s2.hidden = true;
        panelNote("acct-age-note", ""); panelNote("acct-create-note", "");
        panelNote("acct-su-note", "");
      } else {
        var st2 = document.getElementById("acct-step2");
        if (st2) st2.hidden = true;
        panelNote("acct-note", "");
      }
    }
    function showPanelFlow(which) {
      panelEpoch++;
      panelFlow = which;
      if (which === "signup") clearPanelLogin(); else clearPanelSignup();
      var su = document.getElementById("acct-signup-box");
      var li = document.getElementById("acct-login-box");
      if (su) su.hidden = which !== "signup";
      if (li) li.hidden = which !== "login";
      resetPanelBlocks(which === "signup" ? "login" : "signup");
    }
    function renderSignedOut() {
      host.innerHTML =
        '<div class="doctrine-box" id="acct-login-box"><p class="verdict-label">Keep this reading</p>' +
        '<p class="muted">Right now this reading lives on this device. Save it to your ' +
        'account and it is yours on any screen. Sign in with a code we email you — ' +
        'no password, and a handle instead of your real name.</p>' +
        '<label>Email <input id="acct-email" type="email" autocomplete="email" ' +
        'placeholder="you@example.com"></label>' +
        '<p><button type="button" class="btn btn-gold" id="acct-send">Email me a sign-in code</button></p>' +
        '<div id="acct-step2" hidden>' +
        '<label>Sign-in code <input id="acct-code" type="text" inputmode="numeric" ' +
        'autocomplete="one-time-code" maxlength="6" placeholder="6 digits"></label>' +
        '<p><button type="button" class="btn btn-gold" id="acct-verify">Sign in</button></p>' +
        '</div>' +
        '<p class="tiny" id="acct-note" aria-live="polite"></p>' +
        '<p class="tiny">New here? <a href="#signup" id="acct-to-signup">Create your account</a></p></div>' +
        '<div class="doctrine-box" id="acct-signup-box" hidden><p class="verdict-label">Create your account</p>' +
        '<p class="muted">Creating the account starts with one question — ' +
        'your age group. Nothing else is asked until it is answered, and an under-13 ' +
        'answer is refused on the spot: nothing is kept from it.</p>' +
        '<div id="acct-age-block">' +
        '<label><input type="radio" name="panel-ageband" value="under13"> Under 13</label> ' +
        '<label><input type="radio" name="panel-ageband" value="minor"> 13–17</label> ' +
        '<label><input type="radio" name="panel-ageband" value="adult"> 18 or older</label>' +
        '<p><button type="button" class="btn" id="acct-age-continue">Continue</button></p>' +
        '<p class="tiny" id="acct-age-note" aria-live="polite"></p></div>' +
        '<div id="acct-profile-block" hidden>' +
        '<p class="muted">Now a handle and your date of birth — your birthday sets the ' +
        'age rules on the account and never changes afterwards. It is a declaration we ' +
        'rely on to set those rules — we do not check it against ID. Birth time and ' +
        'birthplace are optional and power your chart features.</p>' +
        '<label>Handle <input id="acct-handle" type="text" maxlength="20" ' +
        'placeholder="3–20 letters, numbers or underscores"></label>' +
        '<label>Date of birth <input id="acct-dob" type="date"></label>' +
        '<label>Birth time (optional) <input id="acct-btime" type="time"></label>' +
        '<label>Birthplace (optional) <input id="acct-bplace" type="text" maxlength="80" placeholder="City, region"></label>' +
        '<p class="tiny" id="acct-bplace-note" aria-live="polite"></p>' +
        '<p><button type="button" class="btn" id="acct-create">Continue to email</button></p>' +
        '<p class="tiny" id="acct-create-note" aria-live="polite"></p></div>' +
        '<div id="acct-email-block" hidden>' +
        '<p class="muted">Last step, still in this box — your email. We send a code ' +
        'to it, and entering the code finishes creating the account.</p>' +
        '<label>Email <input id="acct-su-email" type="email" autocomplete="email" placeholder="you@example.com"></label>' +
        '<p><button type="button" class="btn btn-gold" id="acct-su-send">Email me the code</button></p>' +
        '<div id="acct-su-step2" hidden>' +
        '<label>Code <input id="acct-su-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6 digits"></label>' +
        '<p><button type="button" class="btn btn-gold" id="acct-su-verify">Create my account</button></p>' +
        '</div>' +
        '<p class="tiny" id="acct-su-note" aria-live="polite"></p></div>' +
        '<p class="tiny">Already have an account? <a href="#login" id="acct-to-login">Sign in</a></p></div>';
      panelFlow = "login";
      panelEpoch++;
      wireBirthplace("acct-bplace", "acct-bplace-note");
      var toSignup = document.getElementById("acct-to-signup");
      if (toSignup) toSignup.addEventListener("click", function (ev) {
        if (ev && ev.preventDefault) ev.preventDefault();
        showPanelFlow("signup");
      });
      var toLogin = document.getElementById("acct-to-login");
      if (toLogin) toLogin.addEventListener("click", function (ev) {
        if (ev && ev.preventDefault) ev.preventDefault();
        showPanelFlow("login");
      });
      var ageBtn = document.getElementById("acct-age-continue");
      if (ageBtn) ageBtn.addEventListener("click", function () {
        if (panelFlow !== "signup") showPanelFlow("signup");
        var ep = panelEpoch;
        var an = document.getElementById("acct-age-note");
        var picked = document.querySelector('input[name="panel-ageband"]:checked');
        if (!picked) { if (an) an.textContent = "Choose your age group to continue."; return; }
        ageBtn.disabled = true;
        if (an) an.textContent = "Checking…";
        accountCall("/account/auth/age-step", {
          method: "POST", body: { age_band: picked.value }
        }).then(function (r) {
          if (ep !== panelEpoch) return; /* abandoned flow: ignore */
          ageBtn.disabled = false;
          if (r.status === 501) {
            if (an) an.textContent = "Accounts are not open yet — nothing about you was stored.";
            return;
          }
          if (r.data && r.data.ok && r.data.age_pass) {
            panelSignup.agePass = r.data.age_pass;
            var ab = document.getElementById("acct-age-block");
            var pb = document.getElementById("acct-profile-block");
            if (ab) ab.hidden = true;
            if (pb) pb.hidden = false;
          } else if (an) {
            an.textContent = (r.data && r.data.error) || "That step could not be completed.";
          }
        }).catch(function () {
          if (ep !== panelEpoch) return;
          ageBtn.disabled = false;
          if (an) an.textContent = "Could not reach the account service just now.";
        });
      });
      var createBtn = document.getElementById("acct-create");
      if (createBtn) createBtn.addEventListener("click", function () {
        if (panelFlow !== "signup") showPanelFlow("signup");
        var ep = panelEpoch;
        var cn = document.getElementById("acct-create-note");
        createBtn.disabled = true;
        if (cn) cn.textContent = "Checking…";
        accountCall("/account/auth/signup-profile", {
          method: "POST",
          body: {
            age_pass: panelSignup.agePass,
            handle: val("acct-handle"), dob: val("acct-dob"),
            birth_time: val("acct-btime") || undefined,
            birth_place: birthplaceValue("acct-bplace") || undefined
          }
        }).then(function (r) {
          if (ep !== panelEpoch) return; /* abandoned flow: ignore */
          createBtn.disabled = false;
          if (r.status === 501) {
            if (cn) cn.textContent = "Accounts are not open yet — nothing about you was stored.";
            return;
          }
          if (r.data && r.data.ok && r.data.grant) {
            panelSignup.grant = r.data.grant;
            panelSignup.agePass = null;
            if (cn) cn.textContent = "Account started — the email step is right here, in this box.";
            var pb2 = document.getElementById("acct-profile-block");
            var eb2 = document.getElementById("acct-email-block");
            if (pb2) pb2.hidden = true;
            if (eb2) eb2.hidden = false;
            var em = document.getElementById("acct-su-email");
            if (em) em.focus();
          } else if (cn) {
            cn.textContent = (r.data && r.data.error) || "That step could not be completed.";
          }
        }).catch(function () {
          if (ep !== panelEpoch) return;
          createBtn.disabled = false;
          if (cn) cn.textContent = "Could not reach the account service just now.";
        });
      });
      var sendBtn = document.getElementById("acct-send");
      if (sendBtn) sendBtn.addEventListener("click", function () {
        /* Engaging sign-in abandons any half-finished sign-up
         * (showPanelFlow clears its grant and age pass), and this
         * request is a plain login: a creation grant is NEVER
         * sent on a login — the exact leak item 14a names. */
        if (panelFlow !== "login") showPanelFlow("login");
        var ep = panelEpoch;
        var email = val("acct-email");
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          note("Enter the email address the code should go to.");
          return;
        }
        panelLogin.email = email;
        sendBtn.disabled = true;
        note("Sending…");
        accountCall("/account/auth/request-code", {
          method: "POST", body: { email: email }
        }).then(function (r) {
          if (ep !== panelEpoch) return; /* abandoned flow: ignore */
          sendBtn.disabled = false;
          if (r.status === 501) {
            note("Accounts are not open yet — sign-in codes can't be sent until our " +
              "email key is connected. Your reading stays on this page; keep it bookmarked.");
            return;
          }
          if (r.data && r.data.sent) {
            var step2 = document.getElementById("acct-step2");
            if (step2) step2.hidden = false;
            note("Code sent — it works for 10 minutes.");
          } else {
            note((r.data && r.data.error) || "That code could not be sent just now.");
          }
        }).catch(function () {
          if (ep !== panelEpoch) return;
          sendBtn.disabled = false;
          note("Could not reach the account service just now.");
        });
      });
      var verifyBtn = document.getElementById("acct-verify");
      if (verifyBtn) verifyBtn.addEventListener("click", function () {
        if (panelFlow !== "login") showPanelFlow("login");
        var ep = panelEpoch;
        verifyBtn.disabled = true;
        note("Signing in…");
        accountCall("/account/auth/verify", {
          method: "POST",
          body: { email: panelLogin.email, code: val("acct-code") }
        }).then(function (r) {
          if (ep !== panelEpoch) return; /* abandoned flow: ignore */
          verifyBtn.disabled = false;
          if (r.data && r.data.signed_in) {
            clearPanelSignup();
            clearPanelLogin();
            state.member = r.data.member;
            renderSignedIn();
          } else {
            note((r.data && r.data.error) || "That code did not sign you in.");
          }
        }).catch(function () {
          if (ep !== panelEpoch) return;
          verifyBtn.disabled = false;
          note("Could not reach the account service just now.");
        });
      });
      /* The create box's own email step: the code request carries
       * the creation grant (a code request for a new email without
       * one is refused server-side), and its verify is the step
       * that creates the account — against the SIGN-UP's email,
       * never the sign-in box's. */
      var suSendBtn = document.getElementById("acct-su-send");
      if (suSendBtn) suSendBtn.addEventListener("click", function () {
        if (panelFlow !== "signup") showPanelFlow("signup");
        var ep = panelEpoch;
        var email = val("acct-su-email");
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          panelNote("acct-su-note", "Enter the email address the code should go to.");
          return;
        }
        panelSignup.email = email;
        suSendBtn.disabled = true;
        panelNote("acct-su-note", "Sending…");
        accountCall("/account/auth/request-code", {
          method: "POST",
          body: { email: email, signup_grant: panelSignup.grant }
        }).then(function (r) {
          if (ep !== panelEpoch) return; /* abandoned flow: ignore */
          suSendBtn.disabled = false;
          if (r.status === 501) {
            panelNote("acct-su-note", "Accounts are not open yet — sign-in codes can't be sent " +
              "until our email key is connected. Nothing about you was stored.");
            return;
          }
          if (r.data && r.data.sent) {
            var s2 = document.getElementById("acct-su-step2");
            if (s2) s2.hidden = false;
            panelNote("acct-su-note", "Code sent — it works for 10 minutes.");
          } else {
            panelNote("acct-su-note", (r.data && r.data.error) || "That code could not be sent just now.");
          }
        }).catch(function () {
          if (ep !== panelEpoch) return;
          suSendBtn.disabled = false;
          panelNote("acct-su-note", "Could not reach the account service just now.");
        });
      });
      var suVerifyBtn = document.getElementById("acct-su-verify");
      if (suVerifyBtn) suVerifyBtn.addEventListener("click", function () {
        if (panelFlow !== "signup") showPanelFlow("signup");
        var ep = panelEpoch;
        suVerifyBtn.disabled = true;
        panelNote("acct-su-note", "Creating your account…");
        accountCall("/account/auth/verify", {
          method: "POST",
          body: { email: panelSignup.email, code: val("acct-su-code") }
        }).then(function (r) {
          if (ep !== panelEpoch) return; /* abandoned flow: ignore */
          suVerifyBtn.disabled = false;
          if (r.data && r.data.signed_in) {
            clearPanelSignup();
            clearPanelLogin();
            state.member = r.data.member;
            renderSignedIn();
          } else {
            panelNote("acct-su-note", (r.data && r.data.error) || "That code did not finish the account.");
          }
        }).catch(function () {
          if (ep !== panelEpoch) return;
          suVerifyBtn.disabled = false;
          panelNote("acct-su-note", "Could not reach the account service just now.");
        });
      });
    }
    /* Boot on the side-effect-free status check: it creates nothing
     * and sends nothing — it only asks whether the cookie session
     * is live. Through the shared session when the page provides it
     * (reading.html loads session.js first) — one status check per
     * page serves the whole app — and through this file's own call
     * otherwise. */
    var FS = pageGlobal("FateSession");
    var statusPromise = FS && FS.load ? FS.load().then(function (sess) {
      return sess && sess.signedIn
        ? { member: sess.member, email: sess.email || "", profile: sess.profile || null }
        : { member: null };
    }).catch(function () { return { member: null }; })
    : accountCall("/account/auth/status").then(function (r) {
      return (r.status === 200 && r.data && r.data.signed_in && r.data.member)
        ? { member: r.data.member, email: r.data.email || "", profile: r.data.profile || null }
        : { member: null };
    }).catch(function () { return { member: null }; });
    statusPromise.then(function (s) {
      if (s.member) {
        state.member = s.member;
        state.email = s.email || "";
        state.profile = s.profile || null;
        renderSignedIn();
      } else {
        renderSignedOut();
      }
    });
  }

  function formHtml(d) {
    d = d || {};
    var Places = placesApi();
    var signOpts = '<option value="">Choose your sign</option>' + SIGNS.map(function (s) {
      return '<option value="' + s + '"' + (d.sign === s ? " selected" : "") + '>' +
        SIGN_META[s].name + '</option>';
    }).join("");
    var focusOpts = '<option value=""' + (d.focus ? "" : " selected") +
      '>What is this about?</option>' + Object.keys(FOCUS_LABEL).map(function (f) {
      return '<option value="' + f + '"' + (d.focus === f ? " selected" : "") + '>' +
        FOCUS_LABEL[f] + '</option>';
    }).join("");
    return '<form id="reading-form" class="waitlist-box">' +
      '<h3>Personalize your reading</h3>' +
      '<p class="muted">Your details are calculated in your browser and saved on this device. After paying, the reading is saved to your account — automatically while you are signed in, or when you choose the save offer if you are not — and the record it was built from is then stored on our account service, so you can open the reading on any device; deleting the reading or the account removes it.</p>' +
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
    /* The record bound to THIS page's verified session — its order
       snapshot. The re-personalize form merges into and writes back
       this record only (see bindForm), never the global draft. */
    var orderRecord = null;
    /* The member session (Mosaic's ruling, Dec 31, 2026, 19:34 CST:
       "One login should carry memory all throughout the app").
       Loaded once, through FateSession where the page provides it
       (reading.html does) and otherwise through this file's own
       status call, and raced against a short timeout so a slow
       account service can never hold a paid reading hostage — on
       any failure the page proceeds as a guest, exactly as before.
       The session NEVER feeds the order snapshot or the device
       draft: it only prefills the personalize form, visibly, and
       powers the account panel below. Resolves to
       { member, profile, signId } or null. */
    var sessionPromise = null;
    function memberSession() {
      if (sessionPromise) return sessionPromise;
      var FS = pageGlobal("FateSession");
      var raw = FS && FS.load ? FS.load() : accountCall("/account/auth/status")
        .then(function (r) {
          return (r.status === 200 && r.data) ? r.data : { signed_in: false };
        })
        .catch(function () { return { signed_in: false }; });
      sessionPromise = Promise.race([
        Promise.resolve(raw),
        new Promise(function (res) { setTimeout(function () { res(null); }, 1500); })
      ]).then(function (sess) {
        if (!sess) return null;
        if (sess.signedIn && sess.member) {
          return { member: sess.member, profile: sess.profile || null,
            signId: sess.sign ? sess.sign.id : signIdForProfile(sess.profile) };
        }
        if (sess.signed_in && sess.member) {
          return { member: sess.member, profile: sess.profile || null,
            signId: signIdForProfile(sess.profile) };
        }
        return null;
      }).catch(function () { return null; });
      return sessionPromise;
    }
    /* The profile birthday's Sun sign, computed by the same
       ephemeris the readings use — never a date-range table. */
    function signIdForProfile(profile) {
      if (!profile || !profile.dob || !deps.Astro) return "";
      try {
        var chart = deps.Astro.natalChart(new Date(profile.dob + "T12:00:00Z"), 0, 0, false);
        var sun = null;
        (chart.planets || []).forEach(function (p) { if (p.name === "Sun") sun = p; });
        var id = sun && sun.sign ? String(sun.sign).toLowerCase() : "";
        return SIGNS.indexOf(id) >= 0 ? id : "";
      } catch (e) { return ""; }
    }
    /* The account profile as personalize-form values. The
       birthplace is offered only when it names a place the app's
       own table knows — free text is never dressed up as
       coordinates the member never gave. The name is resolved
       forgivingly (places.js resolveByName) and offered in the
       table's own spelling: a member who typed "San Antonio, Tx"
       at sign-up gets their real place with no re-entry. */
    function profileFormData(sess) {
      var p = (sess && sess.profile) || {};
      var Places = placesApi();
      var placeName = "";
      var placeLat = null, placeLon = null, placeOffset = null;
      if (p.birth_place && Places) {
        if (typeof Places.resolveByName === "function") {
          var resolved = Places.resolveByName(p.birth_place);
          if (resolved) placeName = resolved.name;
        } else if (typeof Places.indexOfName === "function" &&
                   Places.indexOfName(p.birth_place) >= 0) {
          placeName = p.birth_place;
        }
        if (!placeName && typeof Places.resolveTypedPlace === "function") {
          /* A gazetteer place (anywhere past the 15 presets)
           * travels as the form's custom place: its real
           * coordinates, and the UTC offset its timezone had on
           * the birth date. */
          var typed = Places.resolveTypedPlace(p.birth_place);
          if (typed) {
            placeName = "Custom place";
            placeLat = typed.lat;
            placeLon = typed.lon;
            var dobM = /^(\d{4})-(\d{2})-(\d{2})$/.exec(p.dob || "");
            if (typed.tz && dobM && typeof Places.tzOffsetMs === "function") {
              try {
                placeOffset = Math.round(Places.tzOffsetMs(typed.tz,
                  new Date(Date.UTC(Number(dobM[1]), Number(dobM[2]) - 1,
                    Number(dobM[3]), 12, 0))) / 36000) / 100;
              } catch (e) { placeOffset = null; }
            }
          }
        }
      }
      return {
        sign: sess ? sess.signId || "" : "",
        birthDate: /^\d{4}-\d{2}-\d{2}$/.test(p.dob || "") ? p.dob : "",
        birthTime: /^\d{2}:\d{2}$/.test(p.birth_time || "") ? p.birth_time : "",
        placeName: placeName,
        lat: placeLat, lon: placeLon, offsetHours: placeOffset
      };
    }
    function show(data, opts) {
      orderRecord = data;
      var reading = buildReading(data, deps);
      /* Only the regenerated-from-saved path carries the disclosure:
       * a reading the visitor just generated from the re-personalize
       * form needs no explanation of where its details came from. */
      renderReading(el, reading,
        opts && opts.fromSaved ? savedDisclosure(reading.data) : "");
      var saveBtn = document.getElementById("rf-journal-save");
      if (saveBtn && window.FateJournal && window.FateJournal.saveReading) {
        saveBtn.addEventListener("click", function () {
          window.FateJournal.saveReading(reading);
          var note = document.getElementById("rf-journal-saved");
          if (note) note.textContent = "Saved — find it in your Book of Fate (journal.html).";
          saveBtn.disabled = true;
        });
      }
      if (formHost) {
        var merged = normalize(data);
        /* Profile prefill (the same Dec 31 ruling): fields THIS
           order's record does not carry are filled from the signed-in
           member's account, in the open, under a note that says so.
           The order's own values always win, every field stays
           editable, and nothing is saved anywhere until the buyer
           submits — the form remains formFinal, its values at submit
           the buyer's word. This is a visible starting point, never
           the silent inheritance the draft rules forbid. */
        var filledFromAccount = [];
        if (opts && opts.session) {
          var pv = profileFormData(opts.session);
          /* The mixing gate (profileFillAllowed): on someone
           * else's order the profile fills NOTHING — not the time,
           * not the place, not the sign. */
          if (profileFillAllowed(merged, pv)) {
            if (!merged.birthDate && pv.birthDate) { merged.birthDate = pv.birthDate; filledFromAccount.push("birth date"); }
            if (!merged.birthTime && pv.birthTime) { merged.birthTime = pv.birthTime; filledFromAccount.push("birth time"); }
            if (!merged.placeName && pv.placeName) {
              merged.placeName = pv.placeName;
              filledFromAccount.push("birthplace");
              /* A gazetteer birthplace rides as the custom place:
               * its coordinates and offset come with it, or the
               * form would show a custom place with no place in it. */
              if (pv.placeName === "Custom place") {
                if (merged.lat == null && pv.lat != null) merged.lat = pv.lat;
                if (merged.lon == null && pv.lon != null) merged.lon = pv.lon;
                if (merged.offsetHours == null && pv.offsetHours != null) merged.offsetHours = pv.offsetHours;
              }
            }
            if (!merged.sign && pv.sign) { merged.sign = pv.sign; filledFromAccount.push("sign"); }
          }
        }
        formHost.innerHTML =
          (filledFromAccount.length
            ? '<p class="muted" id="rf-profile-note">From your account: ' +
              filledFromAccount.join(", ") + ' — filled in below. Change any of it; ' +
              'this reading is rebuilt from what the form says when you submit.</p>'
            : "") +
          '<details class="verdict-depth"><summary>Change your details / re-personalize</summary>' +
          formHtml(merged) + '</details>';
      }
      bindForm();
      /* The account save offer rides on a VERIFIED payment only: it
       * appears once this page has confirmed the session with Stripe,
       * and it saves the record exactly as just rendered (a later
       * re-personalize re-renders the offer with the new record). */
      var acctHost = document.getElementById("reading-account-host");
      if (acctHost && verifiedSessionId) {
        initAccountSave(acctHost, verifiedSessionId, reading.data);
      }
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
           (Perplexity re-check, Dec 31, 2026, 13:47 CST). And it is
           bound to THIS order: the merge base is the session's own
           snapshot and the write goes back to the snapshot's key, so
           re-personalizing one paid order can never read or
           overwrite a different order's draft on this device
           (Astra's retest, Dec 31, 2026, 17:32 CST). */
        var data = save({
          sign: val("rf-sign"), focus: val("rf-focus"),
          question: val("rf-question"), person: val("rf-person"),
          birthDate: val("rf-birth"), birthTime: val("rf-time"),
          timeKnown: !!val("rf-time"),
          placeName: place ? place.name : "",
          tz: place ? (place.tz || "") : "",
          lat: place ? place.lat : "", lon: place ? place.lon : "",
          offsetHours: place && place.offsetHours != null ? place.offsetHours : ""
        }, { formFinal: true, baseRecord: orderRecord,
             storageKey: orderKey(verifiedSessionId) });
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
    var verifiedSessionId = "";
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
      verifiedSessionId = sessionId;
      /* This link's own order snapshot — never the global last
         draft (Astra's retest, Dec 31, 2026, 17:32 CST: an old paid
         link reopened after a new draft had begun rendered the new
         person's data under the old order's payment). The member
         session resolves alongside: it can prefill the form from
         the member's OWN account, but it never supplies another
         order's details and never replaces the snapshot. */
      memberSession().then(function (sess) {
        var snapshot = loadOrderSnapshot(sessionId);
        if (snapshot && (snapshot.sign || snapshot.birthDate)) {
          show(snapshot, { fromSaved: true, session: sess });
          return;
        }
        var pv = sess ? profileFormData(sess) : null;
        if (pv && (pv.birthDate || pv.sign)) {
          /* Signed in, nothing saved for this order on this device:
             the form starts from the member's OWN account — named as
             such, every field editable, and the submission becomes
             this session's snapshot exactly as a typed one does. */
          el.innerHTML = '<p class="eyebrow">Payment verified</p>' +
            '<h2 class="verdict-headline">Interpretations according to the greats.</h2>' +
            '<p class="muted">Ptolemy, Vettius Valens, Dorotheus of Sidon, Manilius, Abu Ma\'shar, William Lilly \u2014 ' +
            'and the tarot greats Etteilla, \u00c9liphas L\u00e9vi, Papus, A. E. Waite, Pamela Colman Smith, Crowley &amp; Harris, ' +
            'Jodorowsky, Rachel Pollack. Signed in as ' + esc(sess.member.handle || "member") +
            ' — the details in the form below came from your account. Change any of them; ' +
            'the masters read what the form says when you submit, and the finished reading ' +
            'saves to your account.</p>';
          if (formHost) formHost.innerHTML = formHtml(pv);
          bindForm();
          return;
        }
        el.innerHTML = '<p class="eyebrow">Payment verified</p>' +
          '<h2 class="verdict-headline">Interpretations according to the greats.</h2>' +
          '<p class="muted">Ptolemy, Vettius Valens, Dorotheus of Sidon, Manilius, Abu Ma\'shar, William Lilly \u2014 ' +
          'and the tarot greats Etteilla, \u00c9liphas L\u00e9vi, Papus, A. E. Waite, Pamela Colman Smith, Crowley &amp; Harris, ' +
          'Jodorowsky, Rachel Pollack. Your saved details were not on this device; enter them and they read you, personalized.</p>';
        /* A blank form, deliberately: pre-filling it from the
           device's current draft would hand this order another
           order's details. The submission becomes THIS session's
           snapshot (see bindForm). */
        if (formHost) formHost.innerHTML = formHtml({});
        bindForm();
      });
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
    SERVICES_URL: SERVICES_URL, renderReading: renderReading,
    sessionIdFromSearch: sessionIdFromSearch, startCheckout: startCheckout,
    verifySession: verifySession, CHECKOUT_TIMEOUT_MS: CHECKOUT_TIMEOUT_MS,
    CHECKOUT_NAV_FALLBACK_MS: CHECKOUT_NAV_FALLBACK_MS,
    resetStuckCheckoutButtons: resetStuckCheckoutButtons,
    SIGNS: SIGNS, SIGN_META: SIGN_META, normalize: normalize, merge: merge,
    hasData: hasData, save: save, load: load, signMasters: signMasters,
    saveOrderSnapshot: saveOrderSnapshot, loadOrderSnapshot: loadOrderSnapshot,
    clearLocalReading: clearLocalReading,
    orderKey: orderKey, sessionIdFromUrl: sessionIdFromUrl,
    cardNameFromSelectValue: cardNameFromSelectValue,
    quizReadingPayload: quizReadingPayload,
    gatherFromPage: gatherFromPage, savedDisclosure: savedDisclosure,
    profileFillAllowed: profileFillAllowed, initAccountSave: initAccountSave,
    checkoutPreview: checkoutPreview, applySummaryEdits: applySummaryEdits,
    checkoutBlockReason: checkoutBlockReason,
    renderCheckoutSummaries: renderCheckoutSummaries,
    modernReading: modernReading, buildReading: buildReading };
});
