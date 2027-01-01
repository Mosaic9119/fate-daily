/* Fate Daily — doctrine-comparison funnel.
 *
 * One job above the fold: a free 60-second verdict, no account.
 * Entry is a person/question first, then a sign (or a pulled card).
 * Birth details are optional and only offered after the verdict.
 *
 * Honesty rules baked in:
 * - The masters are modern interpretations written for Fate Daily in each
 *   tradition. They are not quotations and not the masters' source texts.
 * - The $4.99 one-off Council of Masters reading checkout is created by the
 *   fate-daily-verify Worker (Stripe Checkout Session); reading.html
 *   verifies payment via the Worker before generating, from details
 *   saved on-device before checkout (Stripe emails the receipt).
   The daily email signup POSTs to the
 *   verify Worker's /subscribe route, which stores the address in KV;
 *   if the store is unreachable or not yet configured, the UI says so
 *   and offers a plain mailto as an explicit fallback — it never claims
 *   a signup that did not happen. Nothing here fakes analytics.
 * - Measurement is local and inspectable: URL parameters (utm_*, ref),
 *   data-event attributes, a window.FateDailyEvents array, a
 *   "fate-daily:event" CustomEvent, and a capped on-device event log in
 *   localStorage. No event is sent anywhere; there is no analytics backend
 *   on this static site, so we cannot see these events. A future analytics
 *   tool can listen for the CustomEvent without changing the funnel.
 * - Share links encode only sign/card, focus, and date in the URL. There
 *   is no side to pick: interpretations are compared, not debated.
 *   Anyone with the link can read those values. No birth date is put in a
 *   share link.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.FateFunnel = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var WAITLIST_EMAIL = "fatedailyapp@gmail.com";
  /* PURCHASE CTA HOLD (Astra work order, 2026-12-28): sales were held
   * while the paid delivery was repaired, so no one could buy a broken
   * reading. The hold was RESTORED (false) in the same work order once
   * the P0 regression suites passed (paid/forecast/places/worker/matrix
   * tests, 2026-12-28). Set true to pause selling again: every checkout
   * entry point swaps to the free comparison CTA with a pause notice. */
  var CHECKOUT_HOLD = false;
  var WORKER_URL = "https://fate-daily-verify.fatedailyapp.workers.dev";
  /* /subscribe lives on the services Worker (split 2026-12-28 so the
   * payment Workers Stripe secrets are never disturbed by a redeploy). */
  var SERVICES_URL = "https://fate-daily-services.fatedailyapp.workers.dev";
  var SITE_HOST = "fatedaily.app";

  var SIGNS = [
    { id: "aries", name: "Aries", dates: "Mar 21 – Apr 19", element: "Fire", ruler: "Mars",
      gift: "starting before permission arrives", shadow: "starting the fight instead of the work" },
    { id: "taurus", name: "Taurus", dates: "Apr 20 – May 20", element: "Earth", ruler: "Venus",
      gift: "loyalty that outlasts weather", shadow: "calling a rut a foundation" },
    { id: "gemini", name: "Gemini", dates: "May 21 – Jun 20", element: "Air", ruler: "Mercury",
      gift: "seeing both sides at speed", shadow: "keeping every door open and walking through none" },
    { id: "cancer", name: "Cancer", dates: "Jun 21 – Jul 22", element: "Water", ruler: "the Moon",
      gift: "remembering what everyone else needed", shadow: "guarding the shell long after the danger passed" },
    { id: "leo", name: "Leo", dates: "Jul 23 – Aug 22", element: "Fire", ruler: "the Sun",
      gift: "warmth people can actually feel", shadow: "auditioning for a room that already chose you" },
    { id: "virgo", name: "Virgo", dates: "Aug 23 – Sep 22", element: "Earth", ruler: "Mercury",
      gift: "making broken things work", shadow: "editing yourself out of your own life" },
    { id: "libra", name: "Libra", dates: "Sep 23 – Oct 22", element: "Air", ruler: "Venus",
      gift: "making peace that holds", shadow: "keeping the peace by swallowing the truth" },
    { id: "scorpio", name: "Scorpio", dates: "Oct 23 – Nov 21", element: "Water", ruler: "Mars",
      gift: "going all the way in", shadow: "testing people, then resenting the exam" },
    { id: "sagittarius", name: "Sagittarius", dates: "Nov 22 – Dec 21", element: "Fire", ruler: "Jupiter",
      gift: "telling the truth with a grin", shadow: "running toward something and away from something, same speed" },
    { id: "capricorn", name: "Capricorn", dates: "Dec 22 – Jan 19", element: "Earth", ruler: "Saturn",
      gift: "building what lasts", shadow: "calling fear patience because it has a planner" },
    { id: "aquarius", name: "Aquarius", dates: "Jan 20 – Feb 18", element: "Air", ruler: "Saturn",
      gift: "seeing the future early", shadow: "being different instead of being finished" },
    { id: "pisces", name: "Pisces", dates: "Feb 19 – Mar 20", element: "Water", ruler: "Jupiter",
      gift: "feeling the room before a word is said", shadow: "intuition on loud, follow-through on mute" }
  ];

  var FOCUSES = [
    { id: "person", label: "The person on my mind", question: "the person who went quiet" },
    { id: "love", label: "Love", question: "your love life" },
    { id: "money", label: "Money", question: "your money" },
    { id: "career", label: "Career", question: "your work" },
    { id: "self", label: "Myself", question: "the person you are becoming" }
  ];

  var ASTRO_MASTERS = {
    "Ptolemy": { era: "2nd century", source: "Tetrabiblos, Book I — the natures and qualities of the planets", doctrine: "Nature and temperament", method: "Reads planetary nature, temperament, dignity, and the physical causes of the heavens. The chart shows what a person is built for; counsel is alignment with that nature.", short: "planetary nature, temperament, and dignity" },
    "Vettius Valens": { era: "2nd century", source: "Anthology, Book IV, chapter 11 — annual profections and the lord of the year", doctrine: "Lot, profection, and time-lords", method: "Reads lots, whole-sign places, annual profections, and time-lords to judge what is allotted and when it ripens. Timing, not effort alone, opens the door.", short: "lots, profections, and the time-lord of the year" },
    "Dorotheus of Sidon": { era: "1st century", source: "Carmen Astrologicum, Book V — elections and interrogations", doctrine: "Nativity and election", method: "Reads the nativity for what is promised, then elects the right moment to act on it. The same act succeeds or fails by the hour chosen for it.", short: "what the nativity promises and the elected hour to act" },
    "Manilius": { era: "1st century", source: "Astronomica, Book II — the twelve places of the chart", doctrine: "Cosmic order and places", method: "Reads the twelve places as a cosmic architecture and the native as one thread in that weave. Counsel is finding the place where your thread bears weight.", short: "the twelve places and your thread in the cosmic weave" },
    "Abu Ma'shar": { era: "9th century", source: "Great Introduction — natures and dignities; On the Great Conjunctions — the great cycles", doctrine: "Cycles and conjunctions", method: "Reads great cycles, conjunctions, and the turning of ages over the individual chart. A personal season is judged inside a much longer turning.", short: "great cycles and conjunctions turning over the chart" },
    "William Lilly": { era: "17th century", source: "Christian Astrology, Book I — significators and dignities; Book II, chapters XIX–XXI — judgment of questions", doctrine: "Horary significators and reception", method: "Casts the question itself and judges significators, reception, and applying aspects: who moves toward whom, and whether the matter perfects. Plain, practical, and timed.", short: "significators, reception, and who applies to whom" }
  };
  var ASTRO_NAMES = Object.keys(ASTRO_MASTERS);
  var TAROT_MASTERS = {
    "Etteilla": { era: "18th century", source: "Etteilla, ou Manière de se récréer avec le jeu de tarots, 1785", doctrine: "Keywords and reversals", method: "Assigns settled upright and reversed keywords to every card and judges the spread by those fixed meanings. One question, one judgment.", short: "fixed upright and reversed keywords" },
    "Eliphas Levi": { era: "19th century", source: "Dogme et Rituel de la Haute Magie, 1854–56", doctrine: "Correspondences", method: "Reads each trump through Hebrew letters, elements, and occult correspondences. The card is a key in a symbolic system, not a picture alone.", short: "Hebrew-letter and elemental correspondences" },
    "Papus": { era: "19th century", source: "Le Tarot des Bohémiens, 1889", doctrine: "The restored system", method: "Systematises the trumps into a complete initiatory architecture and reads position within that system first.", short: "position inside the whole trump system" },
    "Arthur Edward Waite": { era: "20th century", source: "The Pictorial Key to the Tarot, 1910", doctrine: "Symbolism and divinatory meaning", method: "Reads the pictured symbolism against traditional divinatory meanings, cautiously, and warns against forcing a card past what it shows.", short: "pictured symbolism checked against traditional meanings" },
    "Pamela Colman Smith": { era: "20th century", source: "the Waite–Smith deck itself, 1909 — the pictured scenes", doctrine: "The scene itself", method: "Painted a scene on every pip card; her method reads the story in the image — who acts, who waits, where the eye is led — before any keyword.", short: "the story staged in the scene" },
    "Crowley & Harris": { era: "20th century", source: "The Book of Thoth, 1944", doctrine: "Astrology inside the card", method: "Builds astrological and elemental attributions into every card and reads dignity between neighbouring cards.", short: "astrological attributions and elemental dignity" },
    "Jodorowsky": { era: "20th century", source: "The Way of Tarot, 2004 (with Marianne Costa)", doctrine: "The card as medicine", method: "Reads the Marseille image as a mirror of the querent's family story and prescribes a small symbolic act to move it.", short: "the Marseille image and a healing act" },
    "Rachel Pollack": { era: "20th century", source: "Seventy-Eight Degrees of Wisdom, 1980", doctrine: "Story and insight", method: "Reads the spread as a story of insight: mythic parallels and the querent's own associations carry the meaning.", short: "myth, story, and the querent's associations" }
  };


  /* Interpretation pairs, compared side by side. BOTH sides are named
   * historical masters with genuinely different methods (Dot review,
   * Dec 24, 2026: the free comparison must match the six-master promise).
   * The point is the difference in doctrine and method — viewers are not
   * asked to pick a side or declare a winner.
   * {sign} {gift} {shadow} {ruler} {element} {subject} {aMaster}
   * {bMaster} {aShort} {bShort} are substituted. */
  var PAIRS = {
    person: [
      { aMaster: "William Lilly", bMaster: "Vettius Valens", oldV: "The silence is the answer. Do not chase a closed door.",
        oldB: "{aMaster} judges the question by {aShort}: a significator that turns away has answered. {sign} is ruled by {ruler}; your gift is {gift}, and it is being spent on someone who has stopped answering. Do not chase a closed door.",
        newV: "The silence has a season. It is dormant, not cut.",
        newB: "{bMaster} reads {bShort}: silence has a season, and the year has not yet handed you the house where this person speaks. {shadow} wants an answer now; the timing says the thread is dormant, not cut. Wait for the profection to turn, then judge." },
      { aMaster: "Vettius Valens", bMaster: "Dorotheus of Sidon", oldV: "They are not finished with you. The thread holds.",
        oldB: "{aMaster} weighs {aShort}: reception holds, and {element} does not release what it has taken in. {sign} keeps faith past reason, and here the chart keeps it with you. What is bound by lot returns when its time-lord speaks.",
        newV: "A promised return still needs its elected hour.",
        newB: "{bMaster} asks a different question — {bShort}. A promised return still fails if you force the hour. Elect the moment you reach out, enter at the hour that favours peace, and let the election carry what longing cannot." },
      { aMaster: "William Lilly", bMaster: "Abu Ma'shar", oldV: "Send nothing. Let them come to the gate.",
        oldB: "{aMaster} is plain, by {aShort}: the one who asks from weakness loses standing. {sign}, ruled by {ruler}, holds the stronger house here. Guard your dignity, tend your own affairs, and let the other party cross the distance they created.",
        newV: "This quiet belongs to a longer turning than the two of you.",
        newB: "{bMaster} sets your silence inside {bShort}: this quiet belongs to a longer turning, not only to the two of you. {gift} is your strength; spend it on the cycle you can actually move, and let the larger season finish its work." }
    ],
    love: [
      { aMaster: "Vettius Valens", bMaster: "Ptolemy", oldV: "Love comes by lot, not by hunting. Tend your own house.",
        oldB: "{aMaster} reads {aShort} before your wishes: the partner arrives through the house already written, not through hunting. {sign} is made for {gift}. Build the life; the person who fits it finds the door you actually live behind.",
        newV: "Love comes by temperament. Choose who your nature can live with.",
        newB: "{bMaster} reads {bShort}: {element} temperament loves by nature, not negotiation, and {shadow} is the nature to arrange the life around. Choose the person your temperament can actually live with, not the one who excites its worst weather." },
      { aMaster: "Dorotheus of Sidon", bMaster: "William Lilly", oldV: "The next bond is fated and near. Do not refuse it for pride.",
        oldB: "{aMaster} judges {aShort}: Venus in season does not knock twice, and the elected beginning matters. When the next person offers steadiness instead of sparks, take the omen at face value and begin at a good hour.",
        newV: "Near is not the same as perfected. Check who applies.",
        newB: "{bMaster} checks {bShort} first: who applies toward you, and is there reception? Urgency is your oldest tell — {shadow} can look like a fixed fate when it is a repeating pattern. If they move toward you plainly, the matter perfects; if you must chase, it does not." },
      { aMaster: "Ptolemy", bMaster: "Manilius", oldV: "Guard the heart. This season tests it.",
        oldB: "{aMaster} reads {aShort}: affliction to the ruler {ruler} marks a testing season for {sign}, when affection offered now carries a hook. Keep counsel, keep coin, and let the season pass before you promise anything.",
        newV: "Guard the place where your heart restores.",
        newB: "{bMaster} reads {bShort}: some hearts restore in one place and spend in another, and this season your place is the guarded one. {gift} only works from a house that is not being drained. Withdraw, gather, then love from fullness." }
    ],
    money: [
      { aMaster: "Vettius Valens", bMaster: "William Lilly", oldV: "Fortune is allotted. Increase comes by patience, not schemes.",
        oldB: "{aMaster} is blunt, by {aShort}: the lot of fortune does not answer to hustle. {sign}, an {element} sign ruled by {ruler}, gains the old way — one craft, kept accounts, no lending to kin. Your gift is {gift}; fortune rewards it on a long fuse.",
        newV: "Fortune leaks where the significator separates. Close that one leak.",
        newB: "{bMaster} judges {bShort}: money perfects when the significator of substance applies to you with reception, and leaks when it separates. {shadow} is where it separates. Name that one leak, close it, and the same income goes further." },
      { aMaster: "Abu Ma'shar", bMaster: "Vettius Valens", oldV: "A windfall is written, but not this month. Do not borrow against it.",
        oldB: "{aMaster} times wealth by {aShort}: a written increase belongs to a later turning, and borrowing against it spends it twice. {sign} is in a gathering season, not a spending one. Refuse the loan and let it arrive unspent.",
        newV: "This year rewards the boring base. Build in its season.",
        newB: "{bMaster} answers with {bShort}: the year hands you the house it hands you, and this year's house rewards the boring base. One automatic transfer, one cut you will not miss, one skill sold twice — profection favours what is built in its season." },
      { aMaster: "William Lilly", bMaster: "Ptolemy", oldV: "Spend on tools and land. Refuse display.",
        oldB: "{aMaster} judges it plainly, by {aShort}: {element} wealth holds in things that work while you sleep. {sign} loses money proving status and keeps it buying capacity. Every purchase must answer: does it earn, shelter, or endure?",
        newV: "Spend where your temperament is fed, not displayed.",
        newB: "{bMaster} reads {bShort}: your temperament spends where it feels like someone. Arrange the spending around the nature instead of against it — tools and land feed {gift}; display only feeds {shadow}." }
    ],
    career: [
      { aMaster: "Ptolemy", bMaster: "Dorotheus of Sidon", oldV: "Your station rises by mastery. Serve the craft, not the crowd.",
        oldB: "{aMaster} reads career from {aShort}: {ruler} rewards {sign} for depth over display, and honour goes to the one who becomes undeniable at one thing. Refuse scattered titles; take the harder apprenticeship.",
        newV: "Mastery still needs its elected moment. Time the showing.",
        newB: "{bMaster} adds {bShort}: mastery still needs its elected moment — the application, the launch, the ask, timed to a favourable hour. Depth first, then choose the day you show it." },
      { aMaster: "Dorotheus of Sidon", bMaster: "Manilius", oldV: "Stay. The house you are in still owes you its reward.",
        oldB: "{aMaster} elects patience, by {aShort}: a chart with {element} emphasis gains by staying through the full cycle, and leaving now forfeits the harvest your endurance planted. One more season, then judge.",
        newV: "Stay only where your thread bears weight. Otherwise move.",
        newB: "{bMaster} reads {bShort}: staying only pays if this is the place where your thread bears weight. If the house you are in gives your gift no load to carry, the weave itself is telling you to move." },
      { aMaster: "Manilius", bMaster: "Abu Ma'shar", oldV: "A patron appears. Accept guidance from an elder hand.",
        oldB: "{aMaster} sings it as {aShort}: advancement comes through a named superior who vouches for {sign}, and your gift, {gift}, is visible to exactly one person with power. Let them open the door; walk through it prepared.",
        newV: "Patrons belong to seasons. Build what survives the cycle.",
        newB: "{bMaster} sets the patron inside {bShort}: elders open doors in certain turnings and not others. Accept the guidance, but build the thing that survives the cycle, because patrons belong to seasons too." }
    ],
    self: [
      { aMaster: "Ptolemy", bMaster: "Vettius Valens", oldV: "Your nature is fixed and sufficient. Stop apologising for it.",
        oldB: "{aMaster} reads {aShort} as given: {sign}, {element}, ruled by {ruler}, is built for {gift}. The work is not self-replacement; it is alignment. Arrange the life around the nature you were issued and the friction halves.",
        newV: "Your nature is given. This year asks one house of it.",
        newB: "{bMaster} agrees the nature is given, then asks {bShort}: which house does this year activate, and what does it ask of that nature? {shadow} costs most in the profected house. Work there, this year, and leave the rest of the chart alone." },
      { aMaster: "Manilius", bMaster: "Dorotheus of Sidon", oldV: "Endure this season. It is tempering, not punishment.",
        oldB: "{aMaster} reads {aShort}: Saturn's seasons are the forge, not the grave, and {sign} comes out of this one with authority comfort never grants. Keep the routine, keep the counsel, and let time finish its work.",
        newV: "Endure the season, but elect how you enter it.",
        newB: "{bMaster} answers with {bShort}: endurance without election is just suffering on schedule. You cannot skip the season, but you can elect how you enter each hard day of it. Timing is the part that is yours." },
      { aMaster: "Abu Ma'shar", bMaster: "Ptolemy", oldV: "Withdraw and gather. The crowd drains your lot.",
        oldB: "{aMaster} reads {aShort}: some signs shine by reflection and must guard their light. {sign} restores in solitude and spends in company. The counsel is a closed door, a kept hour, and no explanations owed.",
        newV: "Withdraw for the turning, not for a life.",
        newB: "{bMaster} reads {bShort}: withdrawal is right for this turning, wrong as a life. Temperament needs its opposite in small doses — one honest conversation a week, scheduled like medicine, so solitude restores instead of isolating." }
    ]
  };

  var CARD_PAIRS = [
    { aMaster: "Etteilla", bMaster: "Pamela Colman Smith",
      oldV: "The card is an omen. Obey its plain meaning.",
      oldB: "{aMaster} reads {card} by {aShort}: a fixed sign over {subject}, upright or reversed as drawn. What it declares, it declares. Do not soften it with context; act on the literal warning or promise before the week turns.",
      newV: "Read the scene. Someone in it is already acting.",
      newB: "{bMaster} reads {card} by {bShort}: look at who moves, who waits, and where the eye is led over {subject}. The staged story is the reading — find yourself in the scene before you reach for a keyword." },
    { aMaster: "Etteilla", bMaster: "Arthur Edward Waite",
      oldV: "Fate has spoken once. Do not draw again to bargain.",
      oldB: "{aMaster}'s rule was severe, by {aShort}: one question, one card, one judgment. {card} over {subject} is the judgment. Drawing again until the answer pleases you turns a reading into flattery.",
      newV: "Hold the symbol steady. Do not force it past what it shows.",
      newB: "{bMaster} reads {card} by {bShort}: the pictured symbol, checked against its traditional meaning over {subject}, and no further. Where the image and the keyword disagree, that disagreement is the part to sit with." }
  ];

  var ELEMENT_PAIRS = {
    "Air|Air": { oldV: "Two winds. The masters warn of talk without anchor.",
      newV: "Two winds can still carry one sail, if the hour and the house are chosen well." },
    "Air|Earth": { oldV: "Wind over soil: one scatters what the other gathers. A hard lot.",
      newV: "Wind over soil, elected well: one sows the idea, the other gives it a season to root." },
    "Air|Fire": { oldV: "Air feeds fire. The masters call this union fortunate and swift.",
      newV: "Air feeds fire swiftly; the elected beginning decides whether it warms or burns." },
    "Air|Water": { oldV: "Wind on water: feeling stirred, never settled. Guard against drift.",
      newV: "Wind on water, timed well, is a tide table: feeling given hours it can be trusted in." },
    "Earth|Earth": { oldV: "Soil upon soil. A lasting house, if neither refuses to move.",
      newV: "Soil upon soil builds the lasting house, provided one of you elects the seasons of change." },
    "Earth|Fire": { oldV: "Fire on soil: warmth that can scorch the field it means to bless.",
      newV: "Fire on soil, at the right hour, is a hearth; at the wrong one, a scorch. Timing is the counsel." },
    "Earth|Water": { oldV: "Water softens earth, earth gives water shape. The masters approve.",
      newV: "Water softens earth and earth shapes water; the lot is kind, the upkeep is yours." },
    "Fire|Fire": { oldV: "Two flames, one hearth. Great heat; the masters counsel a wide house.",
      newV: "Two flames in a wide house, with elected hours for heat and for rest, can last." },
    "Fire|Water": { oldV: "Steam: exciting, and the masters mark it for burns.",
      newV: "Steam drives engines when it is channelled; elect the channel before the heat." },
    "Water|Water": { oldV: "Deep answering deep. A fated sympathy, with flood in its nature.",
      newV: "Deep answering deep, with one foot on dry land each, is sympathy without flood." }
  };

  function hashString(s) {
    var h = 2166136261;
    s = String(s);
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function signById(id) {
    for (var i = 0; i < SIGNS.length; i++) if (SIGNS[i].id === id) return SIGNS[i];
    return null;
  }
  function focusById(id) {
    for (var i = 0; i < FOCUSES.length; i++) if (FOCUSES[i].id === id) return FOCUSES[i];
    return FOCUSES[0];
  }
  function fill(template, ctx) {
    return template.replace(/\{(\w+)\}/g, function (m, key) {
      return ctx[key] != null ? ctx[key] : m;
    });
  }
  function todayKey(date) {
    var d = date || new Date();
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }
  function validDateKey(s) {
    return /^\d{4}-\d{2}-\d{2}$/.test(String(s || "")) ? s : todayKey();
  }

  /* Why two masters differ: name both methods. This is the comparison. */
  function comparisonFor(kind, aName, bName) {
    var table = kind === "card" ? TAROT_MASTERS : ASTRO_MASTERS;
    var a = table[aName], b = table[bName];
    return {
      difference: aName + ": " + a.doctrine.toLowerCase() + ". " + bName + ": " + b.doctrine.toLowerCase() + ".",
      why: "They differ because their methods look at different things. " + aName +
        " reads " + a.short + " (" + a.source + "). " + bName + " reads " + b.short +
        " (" + b.source + "). Same question, different instrument, different interpretation — compared, not crowned."
    };
  }
  function sideFor(table, name, verdict, body) {
    var m = table[name];
    return {
      master: name,
      label: name,
      tradition: m.era + " · " + m.source,
      source: m.source,
      doctrine: m.doctrine,
      method: m.method,
      verdict: verdict,
      body: body
    };
  }

  /* Deterministic verdict: same sign/card + focus + date always reproduces
   * the same pair, so a shared link shows the recipient the same verdict. */
  function verdictFor(input) {
    input = input || {};
    var focus = focusById(input.focus);
    var date = validDateKey(input.date);
    var sign = signById(input.sign);
    var cardName = input.cardName ? String(input.cardName).slice(0, 60) : null;
    var reversed = !!input.reversed;
    var seed = hashString([sign ? sign.id : "card", cardName || "", reversed ? "r" : "u", focus.id, date].join("|"));
    var pair, subjectLabel, headline;
    if (sign) {
      var pairs = PAIRS[focus.id];
      pair = pairs[seed % pairs.length];
      subjectLabel = sign.name + " \u00b7 " + focus.label;
      headline = pair.aMaster + " and " + pair.bMaster + " read " + sign.name + " on " + focus.question + ", compared.";
    } else {
      pair = CARD_PAIRS[seed % CARD_PAIRS.length];
      subjectLabel = (cardName || "Your card") + (reversed ? " reversed" : "") + " \u00b7 " + focus.label;
      headline = pair.aMaster + " and " + pair.bMaster + " read " + (cardName || "your card") + " on " + focus.question + ", compared.";
    }
    var table = sign ? ASTRO_MASTERS : TAROT_MASTERS;
    var ctx = {
      sign: sign ? sign.name : "you",
      gift: sign ? sign.gift : "seeing clearly",
      shadow: sign ? sign.shadow : "avoiding the plain answer",
      ruler: sign ? sign.ruler : "its ruler",
      element: sign ? sign.element : "your element",
      card: (cardName || "this card") + (reversed ? ", reversed," : ""),
      subject: focus.question,
      aMaster: pair.aMaster, bMaster: pair.bMaster,
      aShort: table[pair.aMaster].short, bShort: table[pair.bMaster].short
    };
    return {
      sign: sign ? sign.id : null,
      signName: sign ? sign.name : null,
      cardName: cardName,
      reversed: reversed,
      focus: focus.id,
      focusLabel: focus.label,
      date: date,
      subjectLabel: subjectLabel,
      headline: headline,
      old: sideFor(table, pair.aMaster, fill(pair.oldV, ctx), fill(pair.oldB, ctx)),
      new: sideFor(table, pair.bMaster, fill(pair.newV, ctx), fill(pair.newB, ctx)),
      comparison: comparisonFor(sign ? "astro" : "card", pair.aMaster, pair.bMaster),
      archetype: sign ? archetypeFor(sign.id, focus.id, date) : null
    };
  }

  /* Free identity label: a 2027 archetype from sign + question. A label to
   * claim and send, not a diagnosis; derived only from inputs already given. */
  var ARCHETYPES = {
    Fire: ["The Spark That Stays", "The Honest Flame", "The First Through the Door"],
    Earth: ["The Patient Builder", "The Quiet Mountain", "The Keeper of the House"],
    Air: ["The Clear-Eyed Messenger", "The Bridge Between Rooms", "The Mind That Lands"],
    Water: ["The Deep Water Reader", "The Tide That Returns", "The Keeper of the Moon"]
  };
  var ARCHETYPE_FOCUS = {
    person: "learning which doors to stop knocking on",
    love: "choosing steadiness over sparks",
    money: "building the boring base that sets you free",
    career: "becoming undeniable, and seen",
    self: "revising the pattern, keeping the nature"
  };
  function archetypeFor(signId, focusId, date) {
    var sign = signById(signId);
    if (!sign) return null;
    var focus = focusById(focusId);
    var seed = hashString(sign.id + "|" + focus.id + "|" + validDateKey(date).slice(0, 4));
    var label = ARCHETYPES[sign.element][seed % ARCHETYPES[sign.element].length];
    return {
      label: label,
      line: label + " — " + sign.name + ", " + ARCHETYPE_FOCUS[focus.id] + ".",
      signName: sign.name, focus: focus.id
    };
  }

  var COMPAT_PAIRS = [
    ["Vettius Valens", "William Lilly"], ["Ptolemy", "Dorotheus of Sidon"],
    ["Manilius", "Abu Ma'shar"], ["Dorotheus of Sidon", "Vettius Valens"],
    ["William Lilly", "Ptolemy"], ["Abu Ma'shar", "Manilius"]
  ];
  function compatVerdict(signAId, signBId, date) {
    var a = signById(signAId), b = signById(signBId);
    if (!a || !b) return null;
    var key = [a.element, b.element].sort().join("|");
    var pair = ELEMENT_PAIRS[key];
    var seed = hashString([a.id, b.id].sort().join("+") + "|" + validDateKey(date));
    var masters = COMPAT_PAIRS[seed % COMPAT_PAIRS.length];
    var aM = ASTRO_MASTERS[masters[0]], bM = ASTRO_MASTERS[masters[1]];
    return {
      a: a, b: b, date: validDateKey(date),
      headline: a.name + " + " + b.name + ": " + masters[0] + " and " + masters[1] + ", compared.",
      old: sideFor(ASTRO_MASTERS, masters[0], pair.oldV,
        a.name + " brings " + a.gift + "; " + b.name + " brings " + b.gift + ". " +
        masters[0] + " judges by " + aM.short + ": " + a.element + " with " + b.element +
        " is a mixture written before either of you speaks, and its seasons decide when it eases."),
      new: sideFor(ASTRO_MASTERS, masters[1], pair.newV,
        masters[1] + " judges by " + bM.short + ": " + a.name + " risks " + a.shadow +
        ", and " + b.name + " risks " + b.shadow +
        ". Name those two, choose your hours well, and most of this pairing's fights lose their script."),
      comparison: comparisonFor("compat", masters[0], masters[1]),
      sides: [
        { who: "Sender", signName: a.name, line: a.name + " brings " + a.gift + " \u2014 and risks " + a.shadow + "." },
        { who: "Recipient", signName: b.name, line: b.name + " brings " + b.gift + " \u2014 and risks " + b.shadow + "." }
      ],
      archetype: archetypeFor(b.id, "person", date)
    };
  }

  /* Sanitised URL parameters. Only known keys/values survive, so a crafted
   * link cannot inject markup or arbitrary state into the funnel. */
  function parseParams(search) {
    var out = {};
    var raw = {};
    String(search || "").replace(/^\?/, "").split("&").forEach(function (part) {
      if (!part) return;
      var i = part.indexOf("=");
      var k = decodeURIComponent(i < 0 ? part : part.slice(0, i));
      var v = i < 0 ? "" : decodeURIComponent(part.slice(i + 1).replace(/\+/g, " "));
      raw[k] = v;
    });
    if (signById(raw.sign)) out.sign = raw.sign;
    if (signById(raw.from)) out.from = raw.from;
    if (FOCUSES.some(function (f) { return f.id === raw.focus; })) out.focus = raw.focus;
    if (raw.flow === "compat" || raw.flow === "verdict") out.flow = raw.flow;
    if (/^\d{1,2}$/.test(raw.card || "") && Number(raw.card) < 78) out.card = Number(raw.card);
    if (raw.rev === "1") out.rev = true;
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw.d || "")) out.date = raw.d;
    ["utm_source", "utm_medium", "utm_campaign", "ref"].forEach(function (k) {
      if (raw[k] && /^[A-Za-z0-9._-]{1,60}$/.test(raw[k])) out[k] = raw[k];
    });
    return out;
  }

  function buildUrl(base, params) {
    var qs = Object.keys(params)
      .filter(function (k) { return params[k] != null && params[k] !== ""; })
      .map(function (k) { return encodeURIComponent(k) + "=" + encodeURIComponent(params[k]); })
      .join("&");
    return base + (qs ? "?" + qs : "") + "#verdict";
  }

  function verdictShareUrl(base, verdict) {
    return buildUrl(base, {
      flow: "verdict",
      sign: verdict.sign || undefined,
      card: verdict.cardName && verdict.cardId != null ? verdict.cardId : undefined,
      rev: verdict.reversed ? "1" : undefined,
      focus: verdict.focus,
      d: verdict.date,
      utm_source: "fate_daily_share",
      utm_medium: "verdict_card",
      utm_campaign: "doctrine_comparison",
      ref: "verdict-share"
    });
  }

  function compatSendUrl(base, fromSignId, focusId) {
    return buildUrl(base, {
      flow: "compat",
      from: fromSignId,
      focus: focusId || "person",
      utm_source: "fate_daily_share",
      utm_medium: "compat_send",
      utm_campaign: "doctrine_comparison",
      ref: "compat-send"
    });
  }

  /* Fallback only: if the Worker's /subscribe store cannot be reached,
   * the UI offers this mailto explicitly as a fallback. It is no longer
   * the signup mechanism — /subscribe stores the address server-side. */
  function waitlistMailto(opts) {
    opts = opts || {};
    var interest = opts.interest === "full-reading"
      ? "the $4.99 one-off Council of Masters reading"
      : "tomorrow's comparison";
    var subject = opts.interest === "full-reading"
      ? "Fate Daily: $4.99 Council of Masters reading"
      : "Fate Daily email signup: tomorrow's comparison";
    var lines = [
      "Add me to the Fate Daily email list for " + interest + ".",
      ""
    ];
    if (opts.email) lines.push("My email: " + opts.email);
    if (opts.signName) lines.push("My sign: " + opts.signName);
    if (opts.focusLabel) lines.push("My question: " + opts.focusLabel);
    lines.push("", "Sent from fatedaily.app.");
    return "mailto:" + WAITLIST_EMAIL +
      "?subject=" + encodeURIComponent(subject) +
      "&body=" + encodeURIComponent(lines.join("\n"));
  }

  /* Pure payload builder for the /subscribe POST — exported for tests.
   * Returns null when the address is not a plausible email. The age
   * group rides along only when one was declared (the Worker refuses
   * the signup without it — the join list is age-gated like every
   * other door). */
  function buildSubscribePayload(email, extra) {
    var e = String(email == null ? "" : email).trim().toLowerCase();
    if (e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return null;
    extra = extra || {};
    var payload = { email: e,
      sign: typeof extra.sign === "string" ? extra.sign.slice(0, 40) : "",
      focus: typeof extra.focus === "string" ? extra.focus.slice(0, 40) : "" };
    if (extra.age_band === "minor" || extra.age_band === "adult") payload.age_band = extra.age_band;
    return payload;
  }

  /* Which door to the services Worker for /subscribe: on
   * fatedaily.app itself the Worker also answers same-site under
   * /api (a first-party route) and that door is preferred — the
   * probe is the forum's side-effect-free status check. A JSON
   * answer means the first-party door is live; anything else falls
   * back to the workers.dev origin. Probed once per page load. */
  var resolvedServicesBase = null;
  function servicesBase() {
    if (resolvedServicesBase) return resolvedServicesBase;
    resolvedServicesBase = Promise.resolve(SERVICES_URL);
    try {
      if (typeof location !== "undefined" && /(^|\.)fatedaily\.app$/.test(location.hostname)) {
        resolvedServicesBase = fetch("/api/forum/auth/status", { method: "GET" })
          .then(function (r) {
            var ct = r.headers.get("content-type") || "";
            return (r.status !== 404 && ct.indexOf("application/json") >= 0) ? "/api" : SERVICES_URL;
          })
          .catch(function () { return SERVICES_URL; });
      }
    } catch (e) { resolvedServicesBase = Promise.resolve(SERVICES_URL); }
    return resolvedServicesBase;
  }

  /* The signed-in member's own sign, as the session module carries
   * it ({ id, name } on a signed-in session) — validated against the
   * funnel's own sign table, so a session value the funnel does not
   * know names nothing. Pure: the render path feeds it the live
   * session; tests feed it plain objects. */
  function memberSignOf(sess) {
    if (!sess || !sess.signedIn || !sess.sign) return null;
    return signById(sess.sign.id) ? sess.sign : null;
  }

  var api = {
    SIGNS: SIGNS, FOCUSES: FOCUSES, ASTRO_MASTERS: ASTRO_MASTERS, TAROT_MASTERS: TAROT_MASTERS,
    WAITLIST_EMAIL: WAITLIST_EMAIL, WORKER_URL: WORKER_URL, SERVICES_URL: SERVICES_URL, CHECKOUT_HOLD: CHECKOUT_HOLD, SITE_HOST: SITE_HOST,
    hashString: hashString, signById: signById, focusById: focusById,
    memberSignOf: memberSignOf,
    todayKey: todayKey, verdictFor: verdictFor, compatVerdict: compatVerdict, archetypeFor: archetypeFor,
    parseParams: parseParams, buildUrl: buildUrl,
    verdictShareUrl: verdictShareUrl, compatSendUrl: compatSendUrl,
    waitlistMailto: waitlistMailto, buildSubscribePayload: buildSubscribePayload
  };

  /* ---------------- Browser UI (skipped under Node tests) ---------------- */
  if (typeof document === "undefined") return api;

  var EVENT_LOG_KEY = "fateDailyEvents";
  window.FateDailyEvents = window.FateDailyEvents || [];
  /* Canonical funnel stages, for whoever reads the local log or a future
   * analytics listener: funnel_landing -> funnel_start -> verdict_complete
   * -> verdict_send -> recipient_complete, plus capture_intent (mailto
   * opened; not a stored signup) and pay_intent (Stripe checkout click for
   * the live $4.99 reading; not proof of revenue). Every event carries the landing
   * UTM/ref parameters so source survives the whole funnel. */
  function track(name, detail) {
    var merged = {};
    var p = (typeof state !== "undefined" && state && state.params) || {};
    ["utm_source", "utm_medium", "utm_campaign", "ref"].forEach(function (k) {
      if (p[k]) merged[k] = p[k];
    });
    Object.keys(detail || {}).forEach(function (k) { merged[k] = detail[k]; });
    var entry = { event: name, at: new Date().toISOString(), detail: merged };
    window.FateDailyEvents.push(entry);
    try { if (window.FateAnalytics) window.FateAnalytics.event(name); } catch (e) { /* analytics never breaks the funnel */ }
    try {
      document.dispatchEvent(new CustomEvent("fate-daily:event", { detail: entry }));
    } catch (e) { /* CustomEvent unsupported; array + data attributes remain */ }
    try {
      var log = JSON.parse(localStorage.getItem(EVENT_LOG_KEY) || "[]");
      log.push(entry);
      localStorage.setItem(EVENT_LOG_KEY, JSON.stringify(log.slice(-200)));
    } catch (e) { /* storage unavailable; measurement is best-effort and local */ }
    return entry;
  }
  api.track = track;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function baseUrl() {
    return window.location.origin + window.location.pathname;
  }

  var state = {
    focus: null, sign: null, cardId: null, cardName: null, reversed: false,
    date: todayKey(), verdict: null, compatFrom: null,
    params: parseParams(window.location.search)
  };

  function verdictCardHtml(v) {
    function side(cls, s) {
      return '<article class="verdict-side ' + cls + '">' +
        '<p class="verdict-label">' + esc(s.label) + '</p>' +
        '<p class="verdict-tradition">' + esc(s.tradition) + '</p>' +
        (s.doctrine ? '<p class="verdict-doctrine">' + esc(s.doctrine) + '</p>' : "") +
        '<p class="verdict-line">' + esc(s.verdict) + '</p>' +
        '<p class="verdict-body">' + esc(s.body) + '</p>' +
        (s.method ? '<p class="verdict-method"><span>Method</span> ' + esc(s.method) + '</p>' : "") +
        (s.source ? '<p class="verdict-method"><span>Method source</span> ' + esc(s.source) + '</p>' : "") +
        '</article>';
    }
    return '<div class="verdict-pair">' + side("old", v.old) +
      '<div class="verdict-vs" aria-hidden="true">compared</div>' + side("new", v.new) + "</div>";
  }

  /* The comparison block: highlight the difference in doctrine and why the
   * interpretations diverge. No side-picking, no winner. */
  function doctrineHtml(v) {
    if (!v.comparison) return "";
    return '<div class="doctrine-box">' +
      '<p class="verdict-label">Why the interpretations differ</p>' +
      '<p class="doctrine-difference">' + esc(v.comparison.difference) + '</p>' +
      '<p class="muted">' + esc(v.comparison.why) + '</p></div>';
  }

  function shareActionsHtml() {
    return '<div class="verdict-share">' +
      '<img id="verdict-preview" alt="Your shareable Fate Daily doctrine-comparison card">' +
      '<div class="share-actions">' +
      '<button type="button" class="btn btn-gold" data-action="share-card" data-event="verdict_share">Share verdict card</button>' +
      '<button type="button" class="btn btn-ghost" data-action="download-card" data-event="verdict_download">Download image</button>' +
      '<button type="button" class="btn btn-ghost" data-action="copy-link" data-event="verdict_copy_link">Copy verdict link</button>' +
      '</div><p class="tiny" id="verdict-share-note" aria-live="polite"></p></div>';
  }

  /* $4.99 offer immediately after the free comparison (Dot review):
   * concrete sample of what paid adds, honest and labelled illustrative. */
  function paidOfferHtml(v) {
    var rows = [
      ["Placement", "Saturn at 14\u00b0 Aquarius (illustrative)"],
      ["House", "Tenth house \u2014 career and public standing (natal chart)"],
      ["Condition / dignity", "Saturn in its domicile: strong essential dignity in traditional rulership"],
      ["Activated technique", "Annual profection: the year activates the tenth place; its ruler is lord of the year"],
      ["Historical authority", "Vettius Valens, Hellenistic astrologer, 2nd century CE"],
      ["Primary source", "Anthology, Book IV, chapter 11 (annual profections / lord of the year)"],
      ["Interpretation", "In Valens' method the year's topics follow the activated place, and delivery follows the lord of the year's natal condition \u2014 here, a domiciled Saturn in the tenth."],
      ["Method disagreement", "William Lilly would not start from the natal year at all for a specific question: in Christian Astrology, Book II, chapters XIX\u2013XXI, a horary chart is cast for the question, and significators, dignity, reception and applying aspects judge whether the matter perfects. Natal timing and horary judgment need different inputs; they are not interchangeable, and the dossier keeps them separate. Electional timing (choosing a moment) is a third input again."]
    ];
    var table = rows.map(function (r) {
      return '<tr><th scope="row">' + r[0] + '</th><td>' + r[1] + '</td></tr>';
    }).join("");
    return '<div class="paid-offer">' +
      '<p class="verdict-label">A personalized comparative dossier</p>' +
      '<h3>The Council of Masters \u2014 $4.99, one-off</h3>' +
      '<p class="muted">You just compared two historical astrologers. The paid dossier runs all six astrologers ' +
      '(Ptolemy, Valens, Dorotheus, Manilius, Abu Ma\'shar, Lilly) and all eight tarot masters on your ' +
      'question and computed chart: placement, house, condition, activated technique, authority, primary source, ' +
      'interpretation, and where the methods disagree \u2014 not longer poetic paragraphs.</p>' +
      '<div class="paid-sample"><p class="tiny">Illustrative sample dossier entry \u2014 not a calculated reading, not your placements:</p>' +
      '<table class="dossier-table">' + table + '</table>' +
      '<p class="tiny">Your dossier uses your computed placements and question. Modern interpretations in each historical tradition, clearly distinguished from the sources themselves; no invented quotations.</p></div>' +
      (CHECKOUT_HOLD
        ? '<p><strong>Sales are paused while we verify the paid delivery.</strong> ' +
          'The free comparison above is the same method the Council uses \u2014 run it as often as you like.</p>' +
          '<p><a class="btn" href="#compare">Run the free comparison</a></p></div>'
        : '<p><button type="button" class="btn btn-gold" data-event="checkout_click" data-checkout-interest="full-reading">Get the Council of Masters \u2014 $4.99</button></p>' +
          '<p class="tiny" data-checkout-status aria-live="polite"></p>' +
          '<p class="tiny">One payment, no subscription or auto-renewal. Secure checkout by Stripe; personalized reading instantly on this site, receipt by email.</p></div>');
  }
  function waitlistHtml(context) {
    return '<div class="waitlist-box">' +
      '<h3>Tomorrow\'s verdict, by email</h3>' +
      '<p class="muted">One verdict a day by email. Tap Join and your address is stored by our ' +
      'signup service — that is the whole of it. Reply to any email to be removed. If the signup ' +
      'service cannot be reached, we will say so and offer an email link instead; we never claim ' +
      'a signup that did not happen.</p>' +
      '<form class="waitlist-form" data-waitlist="' + esc(context) + '">' +
      '<label for="waitlist-email">Your email</label>' +
      '<div class="waitlist-row">' +
      '<input type="email" id="waitlist-email" name="email" autocomplete="email" placeholder="you@example.com" required>' +
      '<button type="submit" class="btn btn-gold" data-event="waitlist_subscribe">Join the list</button>' +
      '</div>' +
      '<label>Your age group — the list is for readers 13 and older ' +
      '<select class="waitlist-age" required>' +
      '<option value="">Choose…</option>' +
      '<option value="under13">Under 13</option>' +
      '<option value="minor">13–17</option>' +
      '<option value="adult">18 or older</option>' +
      '</select></label>' +
      '<p class="tiny" aria-live="polite" data-waitlist-note></p></form></div>';
  }

  function depthHtml() {
    return '<details class="verdict-depth"><summary>Want the full depth? Optional birth details</summary>' +
      '<p class="muted">The verdict above needed no birth data. For your computed chart and all six ancient ' +
      'masters on your real placements, add a birth date — it is calculated in your browser and never sent ' +
      'to a server. It is also never put in a share link.</p>' +
      '<div class="waitlist-row">' +
      '<input type="date" id="verdict-birth-date" aria-label="Birth date (optional)">' +
      '<button type="button" class="btn btn-ghost" data-action="use-birth-date" data-event="optional_birth_details_used">Use it below</button></div>' +
      '<p class="tiny" id="verdict-birth-note" aria-live="polite"></p>' +
      '<p class="verdict-depth-links"><a href="#chart">Birth chart</a> · <a href="#greats">Six ancient masters</a> · ' +
      '<a href="#tarot-greats">Eight tarot masters</a> · <a href="#compare">You + Them synastry</a></p></details>';
  }

  function sendToThemHtml(signId) {
    if (!signId) return "";
    var sign = signById(signId);
    return '<div class="send-them-box"><h3>Send this to them</h3>' +
      '<p class="muted">Compatibility is the comparison that needs two people. Send a link and ' +
      'they land here with ' + esc(sign.name) + ' already filled in — they add their sign and two masters are compared on the pair.</p>' +
      '<div class="share-actions">' +
      '<button type="button" class="btn btn-gold" data-action="send-compat" data-event="compat_send">Send to them</button>' +
      '<button type="button" class="btn btn-ghost" data-action="copy-compat" data-event="compat_copy_link">Copy their link</button>' +
      '</div><p class="tiny" id="compat-send-note" aria-live="polite"></p></div>';
  }

  function archetypeHtml(v) {
    if (!v.archetype) return "";
    return '<div class="archetype-box"><p class="verdict-label">Your 2027 archetype · free</p>' +
      '<p class="archetype-label">' + esc(v.archetype.label) + '</p>' +
      '<p class="muted">' + esc(v.archetype.line) + ' Claim it, send it, compare it with theirs.</p></div>';
  }

  function renderVerdict(app, v, opts) {
    opts = opts || {};
    state.verdict = v;
    if (window.FatePaid) window.FatePaid.save({ sign: v.sign, focus: v.focus,
      focusLabel: v.focusLabel, cardName: v.cardName, reversed: v.reversed, date: v.date });
    app.innerHTML =
      '<p class="eyebrow">Your free verdict · ' + esc(v.subjectLabel) + '</p>' +
      '<h2 class="verdict-headline">' + esc(v.headline) + '</h2>' +
      verdictCardHtml(v) +
      doctrineHtml(v) +
      paidOfferHtml(v) +
      archetypeHtml(v) +
      shareActionsHtml() +
      sendToThemHtml(v.sign) +
      waitlistHtml("verdict") +
      depthHtml() +
      '<p class="tiny verdict-trust">Modern interpretations written for Fate Daily in each tradition — ' +
      'not quotations, and not the masters\' source texts. <a href="#trust">How this works</a></p>' +
      '<div class="verdict-actions"><button type="button" class="link-btn" data-action="restart" data-event="verdict_restart">Start again</button></div>';
    drawVerdictCard(v);
    bindVerdictActions(app);
    applyMemberBirth();
    if (!opts.keepUrl) {
      try {
        window.history.replaceState(null, "", verdictShareUrl(baseUrl(), v));
      } catch (e) { /* file:// or sandboxed; share buttons still build the URL */ }
    }
    track("verdict_viewed", { sign: v.sign, focus: v.focus, card: v.cardName || undefined, shared: !!opts.shared });
    if (!opts.shared) track("verdict_complete", { sign: v.sign, focus: v.focus, archetype: v.archetype ? v.archetype.label : undefined });
    if (!opts.shared) track("comparison_complete", {});
  }

  function renderCompatResult(app, pair) {
    state.compatPair = pair;
    var v = {
      sign: pair.b.id, signName: pair.b.name, focus: "person", focusLabel: "Compatibility",
      date: pair.date, subjectLabel: pair.a.name + " + " + pair.b.name,
      headline: pair.headline, old: pair.old, new: pair.new, comparison: pair.comparison,
      cardName: null, reversed: false, archetype: pair.archetype, sides: pair.sides
    };
    state.verdict = v;
    if (window.FatePaid) window.FatePaid.save({ sign: pair.b.id, otherSign: pair.a.id,
      focus: "person", focusLabel: "Compatibility", date: pair.date });
    app.innerHTML =
      '<p class="eyebrow">Compatibility verdict · ' + esc(v.subjectLabel) + '</p>' +
      '<h2 class="verdict-headline">' + esc(pair.headline) + '</h2>' +
      verdictCardHtml(v) +
      '<div class="compat-sides">' + pair.sides.map(function (side) {
        return '<article class="compat-side"><p class="verdict-label">' + esc(side.who) + ' · ' + esc(side.signName) +
          '</p><p class="verdict-body">' + esc(side.line) + "</p></article>";
      }).join("") + "</div>" +
      doctrineHtml(v) +
      paidOfferHtml(v) +
      archetypeHtml(v) +
      shareActionsHtml() +
      sendToThemHtml(pair.b.id) +
      waitlistHtml("compat") +
      depthHtml() +
      '<p class="tiny verdict-trust">Modern interpretations written for Fate Daily in each tradition — ' +
      'not quotations, and not the masters\' source texts. <a href="#trust">How this works</a></p>' +
      '<div class="verdict-actions"><button type="button" class="link-btn" data-action="restart" data-event="verdict_restart">Get my own verdict</button></div>';
    drawVerdictCard(v);
    bindVerdictActions(app);
    applyMemberBirth();
    track("compat_verdict_viewed", { from: pair.a.id, to: pair.b.id });
    track("recipient_complete", { from: pair.a.id, to: pair.b.id });
    track("verdict_complete", { sign: pair.b.id, focus: "person", compat: true });
  }

  function renderCompatLanding(app, fromSignId) {
    var from = signById(fromSignId);
    state.compatFrom = fromSignId;
    app.innerHTML =
      '<p class="eyebrow">Someone sent you this</p>' +
      '<h2 class="verdict-headline">A ' + esc(from.name) + ' wants two masters compared on the two of you.</h2>' +
      '<p class="sub">Free, 60 seconds, no account. Their side is filled in (' + esc(from.name) +
      '); your side is blank until you add your sign — the pair verdict needs both, and nothing is hidden behind a paywall or account.</p>' +
      '<div class="compat-sides"><article class="compat-side"><p class="verdict-label">Sender · ' + esc(from.name) +
      '</p><p class="verdict-body">' + esc(from.name) + ' brings ' + esc(from.gift) + '.</p></article>' +
      '<article class="compat-side blank"><p class="verdict-label">You · ?</p>' +
      '<p class="verdict-body">Your side unlocks the moment you pick your sign below. That is the whole mechanic — no account, no email first.</p></article></div>' +
      '<div class="sign-grid" role="group" aria-label="Pick your sign">' +
      SIGNS.map(function (s) {
        return '<button type="button" class="sign-btn" data-action="compat-sign" data-sign="' + s.id +
          '" data-event="compat_sign_picked"><strong>' + esc(s.name) + '</strong><span>' + esc(s.dates) + "</span></button>";
      }).join("") + "</div>" +
      '<p class="tiny">No birth date needed for this verdict. The full synastry below asks for both charts, only if you want it.</p>';
    bindVerdictActions(app);
    track("compat_landing_viewed", { from: fromSignId, ref: state.params.ref, utm_source: state.params.utm_source });
  }

  /* The member session, when the session module has resolved it
   * (session.js loads before this file on the home page). Null for
   * every guest and while the check is still in flight — the guest
   * path renders exactly as before. */
  function memberSessionNow() {
    var FS = typeof window !== "undefined" ? window.FateSession : null;
    return FS && FS.current ? FS.current() : null;
  }

  /* The verdict's optional birth-date input, filled from the
   * member's account when it is empty and the account carries a
   * birthday — visibly (the note says where it came from) and
   * editably; "Use it below" then carries it exactly as if typed. */
  function applyMemberBirth() {
    var input = document.getElementById("verdict-birth-date");
    if (!input || input.value) return;
    var sess = memberSessionNow();
    if (sess && sess.signedIn && sess.profile && sess.profile.dob) {
      input.value = sess.profile.dob;
      note("verdict-birth-note",
        "Your birth date from your account is filled in — change it if this reading is not about you.");
    }
  }

  function renderEntry(app) {
    if (!state.focus) {
      app.innerHTML =
        '<h2 class="ask-heading">What is this about?</h2>' +
        '<p class="verdict-sub">Pick a topic. Get a straight answer.</p>' +
        '<div class="focus-grid" role="group" aria-label="Choose your question">' +
        FOCUSES.map(function (f) {
          return '<button type="button" class="focus-btn" data-action="focus" data-focus="' + f.id +
            '" data-event="verdict_focus_picked"><strong>' + esc(f.label) + '</strong><img class="focus-art" src="assets/topics/topic-' + (f.id === "self" ? "myself" : f.id) + '.webp" alt="" aria-hidden="true"></button>';
        }).join("") + "</div>" +
        '<p class="free-note">Free. No account.</p>';
    } else {
      var focus = focusById(state.focus);
      var mine = memberSignOf(memberSessionNow());
      app.innerHTML =
        '<h2 class="ask-heading">' + esc(focus.label) + ' — pick your sign</h2>' +
        '<div class="sign-grid" role="group" aria-label="Pick your sign">' +
        SIGNS.map(function (s) {
          var yours = mine && s.id === mine.id;
          return '<button type="button" class="sign-btn' + (yours ? " yours" : "") +
            '" data-action="sign" data-sign="' + s.id +
            '" data-event="verdict_sign_picked"><strong>' + esc(s.name) + '</strong><span>' + esc(s.dates) +
            (yours ? " · your sign" : "") + "</span></button>";
        }).join("") + "</div>" +
        (mine ? '<p class="tiny">Your sign from your account is <strong>' + esc(mine.name) +
          '</strong> — tap it, or pick any other.</p>' : "") +
        '<div class="verdict-actions">' +
        '<button type="button" class="btn btn-ghost" data-action="pull-card" data-event="verdict_card_pulled">I don\'t know my sign — pull a card</button>' +
        '<button type="button" class="link-btn" data-action="back" data-event="verdict_back">Back</button></div>' +
        '<p class="tiny">No birth date, no birth time, no account. Those are optional depth, after the verdict.</p>';
    }
    bindVerdictActions(app);
  }

  /* ---- Shareable verdict-card image (canvas, no server) ---- */
  function wrap(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    var words = String(text).split(" "), line = "", lines = 0;
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + " " + words[i] : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, y); y += lineHeight; lines++;
        if (maxLines && lines >= maxLines) return y;
        line = words[i];
      } else line = test;
    }
    if (line) { ctx.fillText(line, x, y); y += lineHeight; }
    return y;
  }

  function drawVerdictCard(v) {
    var canvas = document.getElementById("verdict-canvas");
    var preview = document.getElementById("verdict-preview");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var W = canvas.width, H = canvas.height;
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#241656"); bg.addColorStop(0.55, "#0d0a1f"); bg.addColorStop(1, "#1a0f3a");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    var i, seed = hashString(v.subjectLabel + v.date);
    for (i = 0; i < 170; i++) {
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
      var x = seed % W; seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
      var y = seed % H;
      ctx.beginPath(); ctx.arc(x, y, (seed % 20) / 10 + 0.5, 0, Math.PI * 2);
      ctx.fillStyle = seed % 5 === 0 ? "rgba(245,196,81,.85)" : "rgba(235,230,255,.7)";
      ctx.fill();
    }
    var glow = ctx.createRadialGradient(W / 2, 300, 40, W / 2, 300, 520);
    glow.addColorStop(0, "rgba(155,123,255,.35)"); glow.addColorStop(1, "rgba(155,123,255,0)");
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(245,196,81,.9)"; ctx.lineWidth = 3; ctx.strokeRect(40, 40, W - 80, H - 80);
    ctx.strokeStyle = "rgba(245,196,81,.35)"; ctx.lineWidth = 1.5; ctx.strokeRect(58, 58, W - 116, H - 116);
    ctx.textAlign = "center";
    ctx.fillStyle = "#f5c451";
    ctx.font = "64px 'Pirata One', Georgia, serif";
    ctx.fillText("Fate Daily", W / 2, 138);
    ctx.fillStyle = "#bdb2e2";
    ctx.font = "600 26px Helvetica, Arial, sans-serif";
    ctx.fillText(v.subjectLabel.toUpperCase(), W / 2, 188);
    ctx.fillStyle = "#f4f0ff";
    ctx.font = "52px 'Pirata One', Georgia, serif";
    var yy = wrap(ctx, v.headline, W / 2, 262, W - 190, 60, 3);

    function box(top, side, accent) {
      ctx.fillStyle = "rgba(20,13,48,.72)";
      ctx.strokeStyle = accent; ctx.lineWidth = 2;
      var bx = 92, bw = W - 184, bh = 252;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx, top, bw, bh, 22); else ctx.rect(bx, top, bw, bh);
      ctx.fill(); ctx.stroke();
      ctx.textAlign = "center";
      ctx.fillStyle = accent;
      ctx.font = "700 25px Helvetica, Arial, sans-serif";
      ctx.fillText(side.label.toUpperCase(), W / 2, top + 44);
      ctx.fillStyle = "#bdb2e2";
      ctx.font = "italic 600 26px Georgia, serif";
      ctx.fillText((side.doctrine || side.tradition), W / 2, top + 82);
      ctx.fillStyle = "#f4f0ff";
      ctx.font = "italic 600 40px Georgia, serif";
      wrap(ctx, "“" + side.verdict + "”", W / 2, top + 140, bw - 90, 48, 3);
      return top + bh;
    }
    yy = Math.max(yy + 18, 430);
    yy = box(yy, v.old, "#f5c451");
    ctx.fillStyle = "#f5c451";
    ctx.font = "54px 'Pirata One', Georgia, serif";
    ctx.fillText("compared", W / 2, yy + 58);
    yy = box(yy + 82, v.new, "#9b7bff");

    ctx.fillStyle = "#f4f0ff";
    ctx.font = "58px 'Pirata One', Georgia, serif";
    ctx.font = "44px 'Pirata One', Georgia, serif";
    wrap(ctx, v.comparison ? v.comparison.difference : "Two doctrines, compared.", W / 2, yy + 86, W - 190, 52, 2);
    if (v.archetype) {
      ctx.fillStyle = "#ffe29a";
      ctx.font = "600 30px Helvetica, Arial, sans-serif";
      ctx.fillText("2027 archetype: " + v.archetype.label, W / 2, H - 158);
    }
    ctx.fillStyle = "#bdb2e2";
    ctx.font = "600 28px Helvetica, Arial, sans-serif";
    ctx.fillText("Free comparison, no account — " + SITE_HOST, W / 2, H - 118);
    ctx.font = "23px Helvetica, Arial, sans-serif";
    ctx.fillText("Modern interpretations in each tradition, not quotations.", W / 2, H - 78);
    if (preview) preview.src = canvas.toDataURL("image/png");
  }

  function cardFileName(v) {
    return "fate-daily-verdict-" + String(v.subjectLabel).toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".png";
  }
  function downloadCard() {
    var canvas = document.getElementById("verdict-canvas");
    if (!canvas || !state.verdict) return;
    var a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = cardFileName(state.verdict);
    document.body.appendChild(a); a.click(); a.remove();
    track("verdict_download", { sign: state.verdict.sign, focus: state.verdict.focus });
  }
  function note(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }
  function copyText(text, noteId, okText) {
    function done() { note(noteId, okText); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { note(noteId, text); });
    } else {
      note(noteId, text);
    }
  }

  function bindVerdictActions(app) {
    app.querySelectorAll("[data-action]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var action = btn.getAttribute("data-action");
        if (action === "focus") {
          state.focus = btn.getAttribute("data-focus");
          track("funnel_start", { focus: state.focus });
          track("verdict_focus_picked", { focus: state.focus });
          renderEntry(app);
        } else if (action === "back") {
          state.focus = null; renderEntry(app);
        } else if (action === "sign") {
          state.sign = btn.getAttribute("data-sign");
          state.cardId = null; state.cardName = null;
          track("verdict_sign_picked", { sign: state.sign, focus: state.focus });
          var v = verdictFor({ sign: state.sign, focus: state.focus, date: state.date });
          renderVerdict(app, v);
        } else if (action === "pull-card") {
          var deck = window.TAROT_DECK || [];
          if (!deck.length) { note("verdict-share-note", "Deck unavailable; pick your sign instead."); return; }
          var idx = Math.floor(Math.random() * deck.length);
          state.cardId = deck[idx].id != null ? deck[idx].id : idx;
          state.cardName = deck[idx].name;
          state.reversed = Math.random() < 0.5;
          state.sign = null;
          track("verdict_card_pulled", { card: state.cardName, focus: state.focus });
          var cv = verdictFor({ cardName: state.cardName, reversed: state.reversed, focus: state.focus, date: state.date });
          cv.cardId = state.cardId;
          renderVerdict(app, cv);
        } else if (action === "compat-sign") {
          var theirSign = btn.getAttribute("data-sign");
          track("funnel_start", { focus: "person", recipient: true });
          track("compat_sign_picked", { from: state.compatFrom, to: theirSign });
          var pair = compatVerdict(state.compatFrom, theirSign, state.date);
          if (pair) renderCompatResult(app, pair);
        } else if (action === "share-card") {
          var url = verdictShareUrl(baseUrl(), state.verdict);
          var text = state.verdict.headline +
            (state.verdict.archetype ? " My 2027 archetype: " + state.verdict.archetype.label + "." : "") +
            " " + state.verdict.old.master + ": “" + state.verdict.old.verdict + "” " + state.verdict.new.master + ": “" +
            state.verdict.new.verdict + "” " +
            (state.verdict.comparison ? state.verdict.comparison.why : "");
          track("verdict_send", { method: "share", sign: state.verdict.sign, focus: state.verdict.focus });
          track("verdict_share", { sign: state.verdict.sign, focus: state.verdict.focus });
          var canvas = document.getElementById("verdict-canvas");
          if (canvas && canvas.toBlob && navigator.share) {
            canvas.toBlob(function (blob) {
              var file = blob && window.File ? new File([blob], cardFileName(state.verdict), { type: "image/png" }) : null;
              if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
                navigator.share({ files: [file], text: text + " " + url }).catch(function () {});
              } else {
                navigator.share({ title: "Fate Daily verdict", text: text, url: url })
                  .catch(function () { copyText(url, "verdict-share-note", "Link copied — send it to them."); });
              }
            }, "image/png");
          } else if (navigator.share) {
            navigator.share({ title: "Fate Daily verdict", text: text, url: url })
              .catch(function () { copyText(url, "verdict-share-note", "Link copied — send it to them."); });
          } else {
            copyText(url, "verdict-share-note", "Link copied — send it to them. Or download the image above.");
          }
        } else if (action === "download-card") {
          downloadCard();
        } else if (action === "copy-link") {
          var link = verdictShareUrl(baseUrl(), state.verdict);
          track("verdict_send", { method: "copy_link", sign: state.verdict.sign, focus: state.verdict.focus });
          track("verdict_copy_link", { sign: state.verdict.sign, focus: state.verdict.focus });
          copyText(link, "verdict-share-note", "Comparison link copied. It carries your sign and question — no birth data.");
        } else if (action === "send-compat" || action === "copy-compat") {
          var fromSign = state.verdict && state.verdict.sign;
          if (!fromSign) return;
          var compatUrl = compatSendUrl(baseUrl(), fromSign, state.focus || "person");
          track("verdict_send", { method: action === "send-compat" ? "compat_share" : "compat_copy_link", from: fromSign });
          track(action === "send-compat" ? "compat_send" : "compat_copy_link", { from: fromSign });
          if (action === "send-compat" && navigator.share) {
            navigator.share({
              title: "Fate Daily compatibility verdict",
              text: "Two masters, compared on us. Add your sign and see both interpretations:",
              url: compatUrl
            }).catch(function () { copyText(compatUrl, "compat-send-note", "Their link copied — send it to them."); });
          } else {
            copyText(compatUrl, "compat-send-note", "Their link copied — send it to them. Your sign is prefilled; they add theirs.");
          }
        } else if (action === "use-birth-date") {
          var input = document.getElementById("verdict-birth-date");
          var value = input && input.value;
          if (!value) { note("verdict-birth-note", "Pick a birth date first, or skip it — the verdict stands without it."); return; }
          ["chart-date", "greats-date", "cmp-a-date", "compat-a", "zodiac-date"].forEach(function (id) {
            var el = document.getElementById(id);
            if (el) el.value = value;
          });
          if (window.FatePaid) window.FatePaid.save({ birthDate: value });
          track("optional_birth_details_used", {});
          note("verdict-birth-note", "Filled in below, in your browser only. Open Birth Chart or Six Ancient Masters when ready.");
        } else if (action === "restart") {
          state.focus = null; state.sign = null; state.cardName = null;
          state.verdict = null; state.compatFrom = null;
          try { window.history.replaceState(null, "", baseUrl() + "#verdict"); } catch (e) {}
          renderEntry(app);
        }
      });
    });

    app.querySelectorAll("[data-waitlist]").forEach(function (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var emailInput = form.querySelector("input[type='email']");
        var email = emailInput ? emailInput.value.trim() : "";
        var noteEl = form.querySelector("[data-waitlist-note]");
        /* The age group comes before the address is sent anywhere:
         * no group chosen, no signup; under 13, nothing is stored. */
        var ageSel = form.querySelector(".waitlist-age");
        var ageBand = ageSel ? ageSel.value : "";
        if (!ageBand) {
          if (noteEl) noteEl.textContent = "Choose your age group first — the list is for readers 13 and older.";
          return;
        }
        if (ageBand === "under13") {
          if (noteEl) noteEl.textContent = "The email list is for readers 13 and older — nothing was stored. The site itself stays open to read.";
          return;
        }
        var payload = buildSubscribePayload(email, {
          sign: state.verdict ? state.verdict.signName : "",
          focus: state.verdict ? state.verdict.focusLabel : "",
          age_band: ageBand
        });
        if (!payload) {
          if (noteEl) noteEl.textContent = "Enter a valid email address — or just email " + WAITLIST_EMAIL + " directly.";
          return;
        }
        var context = form.getAttribute("data-waitlist");
        track("capture_intent", { method: "worker", context: context });
        if (noteEl) noteEl.textContent = "Joining…";
        function fallback() {
          track("waitlist_mailto_open", { context: context, fallback: true });
          if (noteEl) noteEl.innerHTML = "The signup service could not be reached, so nothing was stored. " +
            '<a href="' + esc(waitlistMailto({
              email: email,
              signName: state.verdict ? state.verdict.signName : null,
              focusLabel: state.verdict ? state.verdict.focusLabel : null
            })) + '">Email us to join instead</a> — you are added once you press send there.';
        }
        servicesBase().then(function (base) {
          return fetch(base + "/subscribe", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(payload)
          });
        }).then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (data) {
            if (res.ok && data && data.stored === true) {
              track("waitlist_subscribed", { context: context });
              if (noteEl) noteEl.textContent = "You're on the list — one verdict a day, by email. Reply to any email to be removed.";
              if (emailInput) emailInput.value = "";
            } else { fallback(); }
          });
        }).catch(fallback);
      });
    });
  }

  /* Compatibility send-to-them block in the compatibility section: build a
   * referral link from a chosen sign without needing a verdict first. */
  function initCompatSend() {
    var select = document.getElementById("compat-send-sign");
    var button = document.getElementById("compat-send-btn");
    var copyBtn = document.getElementById("compat-send-copy");
    if (!select || !button) return;
    SIGNS.forEach(function (s) {
      var opt = document.createElement("option");
      opt.value = s.id; opt.textContent = s.name + " (" + s.dates + ")";
      select.appendChild(opt);
    });
    if (state.params.from) select.value = state.params.from;
    function url() { return compatSendUrl(baseUrl(), select.value, "person"); }
    button.addEventListener("click", function () {
      track("verdict_send", { method: "compat_share", from: select.value, source: "compat_section" });
      track("compat_send", { from: select.value, source: "compat_section" });
      if (navigator.share) {
        navigator.share({
          title: "Fate Daily compatibility verdict",
          text: "Two masters, compared on us. Add your sign and see both interpretations:",
          url: url()
        }).catch(function () { copyText(url(), "compat-section-note", "Their link copied — send it to them."); });
      } else {
        copyText(url(), "compat-section-note", "Their link copied — send it to them. Your sign is prefilled; they add theirs.");
      }
    });
    if (copyBtn) copyBtn.addEventListener("click", function () {
      track("verdict_send", { method: "compat_copy_link", from: select.value, source: "compat_section" });
      track("compat_copy_link", { from: select.value, source: "compat_section" });
      copyText(url(), "compat-section-note", "Their link copied — send it to them. Your sign is prefilled; they add theirs.");
    });
  }

  /* Pricing checkout buttons: paid.js POSTs to the verify Worker and
   * redirects to Stripe; here we only record the funnel stages locally. */
  function initPricingWaitlist() {
    document.querySelectorAll("[data-checkout-interest]").forEach(function (el) {
      el.addEventListener("click", function () {
        track("pay_intent", { interest: el.getAttribute("data-checkout-interest"), price: "$4.99", live: true });
        track("checkout_click", { context: "pricing", interest: el.getAttribute("data-checkout-interest") });
        track("paid_offer_click", {});
        track("checkout_start", {});
      });
    });
  }

  function init() {
    var app = document.getElementById("verdict-app");
    initCompatSend();
    initPricingWaitlist();
    if (!app) return;
    var p = state.params;
    track("funnel_landing", {
      flow: p.flow, ref: p.ref, utm_source: p.utm_source,
      utm_medium: p.utm_medium, utm_campaign: p.utm_campaign
    });
    if (p.flow === "compat" && p.from) {
      state.focus = p.focus || "person";
      renderCompatLanding(app, p.from);
      return;
    }
    if (p.sign || p.card != null) {
      state.focus = p.focus || "person";
      state.date = p.date || todayKey();
      var v;
      if (p.sign) {
        state.sign = p.sign;
        v = verdictFor({ sign: p.sign, focus: state.focus, date: state.date });
      } else {
        var deck = window.TAROT_DECK || [];
        var card = deck[p.card] || deck.filter(function (c) { return c.id === p.card; })[0];
        if (!card) { renderEntry(app); return; }
        state.cardId = p.card; state.cardName = card.name; state.reversed = !!p.rev;
        v = verdictFor({ cardName: card.name, reversed: state.reversed, focus: state.focus, date: state.date });
        v.cardId = p.card;
      }
      renderVerdict(app, v, { shared: true, keepUrl: true });
      return;
    }
    if (p.focus) state.focus = p.focus;
    renderEntry(app);
    /* If the member session resolves after the first render, the
     * sign step and the birth input pick the member up then: the
     * sign grid re-renders with their sign marked, and an empty
     * birth input fills from the account. A verdict already on
     * screen is never re-rendered under the visitor. */
    var FS = typeof window !== "undefined" ? window.FateSession : null;
    if (FS && FS.onReady) {
      FS.onReady(function () {
        if (state.focus && !state.verdict) renderEntry(app);
        applyMemberBirth();
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  return api;
});
