/* Fate Daily — doctrine-comparison funnel.
 *
 * One job above the fold: a free 60-second verdict, no account.
 * Entry is a person/question first, then a sign (or a pulled card).
 * Birth details are optional and only offered after the verdict.
 *
 * Honesty rules baked in:
 * - The masters are modern interpretations written for Fate Daily in each
 *   tradition. They are not quotations and not the masters' source texts.
 * - The $4.99 one-off Full Masters\' Reading is live via Stripe Payment
 *   Link checkout; personalized reading generated instantly on reading.html
   from details saved on-device before checkout (Stripe emails the receipt).
   The daily email signup is a plain
 *   mailto (see below), not a stored signup. Nothing here fakes analytics.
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
  var CHECKOUT_URL = "https://buy.stripe.com/4gMaEX1Pp7O5e2U3f2awo00";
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

  var OLD_ASTROLOGERS = ["Vettius Valens", "William Lilly", "Ptolemy", "Dorotheus of Sidon", "Abu Ma'shar", "Manilius"];
  var OLD_TAROT = ["Etteilla", "Arthur Edward Waite", "Papus", "Eliphas Levi"];

  /* Interpretation pairs, compared side by side. The old doctrine treats
   * the pattern as given by nature/fate and counsels timing or endurance;
   * modern doctrine treats the same pattern as learned and changeable.
   * The point is the difference in doctrine and method — viewers are not
   * asked to pick a side or declare a winner.
   * {sign} {gift} {shadow} {ruler} {element} {subject} are substituted. */
  var PAIRS = {
    person: [
      { oldV: "The silence is the answer. Do not chase a closed door.",
        oldB: "In the old doctrine a significator that turns away has judged the matter. {sign} is ruled by {ruler}; your gift is {gift}, and it is being spent on someone who has stopped answering. Wait for the season to turn. If they return, they return on fate's timing, not yours.",
        newV: "The silence is a pattern, not a verdict. You can break it.",
        newB: "Modern astrology reads this as attachment, not destiny: {shadow}. The pull you feel says more about the unfinished loop in you than about them. One honest message or one clean decision ends the haunting either way. The decision is yours, which is exactly why it hurts." },
      { oldV: "They are not finished with you. The thread holds.",
        oldB: "The old masters would weigh reception: {element} does not release what it has taken in. {sign} keeps faith past reason, and here the chart keeps it with you. Do not force the hour. What is bound by lot returns when its time-lord speaks.",
        newV: "You are not finished with the story. That is different.",
        newB: "The new reading is blunter: {shadow} is doing the holding. Hope is not evidence. If this person wanted a place in your life, you would not need a reading to confirm it. Grieve the version of them you invented, then see who actually shows up." },
      { oldV: "Send nothing. Let them come to the gate.",
        oldB: "Horary judgment is plain: the one who asks from weakness loses standing. {sign}, ruled by {ruler}, holds the stronger house here. Guard your dignity, tend your own affairs, and let the other party cross the distance they created.",
        newV: "Say the true thing once, then stop performing patience.",
        newB: "Waiting in silence is also a message, and yours reads as fear of the answer. {gift} is your strength; use it plainly. One clear sentence, no chasing after. Their reply, or its absence, is data you are allowed to act on." }
    ],
    love: [
      { oldV: "Love comes by lot, not by hunting. Tend your own house.",
        oldB: "Valens would read your lot of fortune before your wishes: the partner arrives through the house already written, not through effort. {sign} is made for {gift}. Build the life; the person who fits it finds the door you actually live behind.",
        newV: "Love comes by pattern change. Your picker is the problem.",
        newB: "The modern reading asks who you keep choosing and why. {shadow} has a type, and the type has a cost. Change what feels like chemistry, tolerate the boring kind of safe for one month, and watch who becomes visible." },
      { oldV: "The next bond is fated and near. Do not refuse it for pride.",
        oldB: "In the old scheme, Venus in season does not knock twice. {element} signs love by nature, not negotiation. When the next person offers steadiness instead of sparks, the masters say take the omen at face value.",
        newV: "Near is not the same as right. Check the pattern first.",
        newB: "Urgency is your oldest tell. {shadow} dresses itself as destiny every time. Slow the next beginning down on purpose: consistency over intensity, questions over chemistry. The right person survives being known slowly." },
      { oldV: "Guard the heart. This season tests it.",
        oldB: "The old masters mark seasons of trial for {sign}: affliction to the ruler {ruler} means affection offered now carries a hook. Keep counsel, keep coin, and let the testing season pass before you promise anything.",
        newV: "Open the heart, but keep your eyes open with it.",
        newB: "Guardedness is the pattern, not the protection. {gift} only works when someone is allowed close enough to receive it. Risk small, verify fast, and stop pre-rejecting people for crimes your past committed." }
    ],
    money: [
      { oldV: "Fortune is allotted. Increase comes by patience, not schemes.",
        oldB: "The lot of fortune does not answer to hustle. {sign}, an {element} sign ruled by {ruler}, gains the old way: one craft, kept accounts, no lending to kin. Your gift is {gift}; fortune rewards it on a long fuse.",
        newV: "Fortune is a system. Yours has a leak with a name.",
        newB: "Modern reading: money follows the pattern underneath it, and yours is {shadow}. Track every outflow for fourteen days without judging it. The leak will introduce itself. Fix that one thing before chasing any new income." },
      { oldV: "A windfall is written, but not this month. Do not borrow against it.",
        oldB: "The old masters time wealth by profection: the year hands you the house it hands you. {sign} is in a gathering season, not a spending one. Refuse the loan, refuse the gamble, and let the written increase arrive unspent.",
        newV: "No windfall is coming to save the spreadsheet. Build the boring base.",
        newB: "Waiting for rescue is the most expensive habit you own. {gift} can build a base in ninety days: one automatic transfer, one cut you will not miss, one skill sold twice. Boring is the sound of it working." },
      { oldV: "Spend on tools and land. Refuse display.",
        oldB: "Lilly would judge it plainly: {element} wealth holds in things that work while you sleep. {sign} loses money proving status and keeps it buying capacity. Every purchase this season must answer: does it earn, shelter, or endure?",
        newV: "Spend on the life, not the proof of the life.",
        newB: "The modern interpretation agrees on the leak and differs on the cure: {shadow} spends to feel like someone. Name the feeling first, buy second. Half your purchases are auditions; retire from the stage and keep the money." }
    ],
    career: [
      { oldV: "Your station rises by mastery. Serve the craft, not the crowd.",
        oldB: "Ptolemy reads career from the ruler's condition: {ruler} rewards {sign} for depth over display. The old masters promise honour to the one who becomes undeniable at one thing. Refuse scattered titles; take the harder apprenticeship.",
        newV: "Your station rises by visibility. Undeniable and unseen is unemployed.",
        newB: "Modern reading: {shadow} keeps the work private and calls it humility. Ship the thing, show the receipts, ask for the title out loud. Competence is table stakes; being known for it is the raise." },
      { oldV: "Stay. The house you are in still owes you its reward.",
        oldB: "Dorotheus would elect patience: a chart with {element} emphasis gains by staying through the full cycle. Leaving now forfeits the harvest your endurance planted. One more season, then judge.",
        newV: "Leave, or renegotiate like you mean it. Loyalty is not a pension.",
        newB: "The new masters call it what it is: {shadow} has kept you negotiating against yourself. Price your work in the open market this month. Even if you stay, stay at market rate, with the offer in writing." },
      { oldV: "A patron appears. Accept guidance from an elder hand.",
        oldB: "In the old doctrine, the tenth house is peopled: advancement comes through a named superior who vouches for {sign}. Your gift, {gift}, is visible to exactly one person with power. Let them open the door; walk through it prepared.",
        newV: "No patron is coming. Become your own introduction.",
        newB: "Waiting to be discovered is the pattern wearing a crown. {gift} is real, but it needs witnesses. Publish the work weekly, borrow audiences shamelessly, and let proof do the introducing." }
    ],
    self: [
      { oldV: "Your nature is fixed and sufficient. Stop apologising for it.",
        oldB: "The old masters read temperament as given: {sign}, {element}, ruled by {ruler}, is built for {gift}. The work is not self-replacement; it is alignment. Arrange the life around the nature you were issued and the friction halves.",
        newV: "Your nature is a draft. The pattern can be revised.",
        newB: "Modern astrology treats the chart as a starting pattern, not a sentence: {shadow} is learned, and learned things unlearn. Pick the one behaviour that costs you most and practise its opposite badly for thirty days." },
      { oldV: "Endure this season. It is tempering, not punishment.",
        oldB: "Saturn's seasons are read by the old masters as the forge, not the grave. {sign} comes out of this one with authority that comfort never grants. Keep the routine, keep the counsel, and let time finish its work.",
        newV: "Change the conditions. Endurance is not a personality.",
        newB: "The new reading refuses the forge story: {shadow} calls every bad fit a lesson so you never have to leave it. Change one condition this week — room, roster, routine — and see how much of the suffering was scenery." },
      { oldV: "Withdraw and gather. The crowd drains your lot.",
        oldB: "Manilius sings it as cosmology: some signs shine by reflection and must guard their light. {sign} restores in solitude and spends in company. The old counsel is a closed door, a kept hour, and no explanations owed.",
        newV: "Go toward people. Isolation is the pattern, not the cure.",
        newB: "The modern verdict is opposite: {shadow} uses solitude to avoid being known. One honest conversation a week, scheduled like medicine. You do not need a crowd; you need witnesses." }
    ]
  };

  var CARD_PAIRS = [
    { oldV: "The card is an omen. Obey its plain meaning.",
      oldB: "The old tarot masters read {card} as a fixed sign over {subject}: what it declares, it declares. Do not soften it with context. Act on the literal warning or promise before the week turns.",
      newV: "The card is a mirror. Interrogate what it stirred.",
      newB: "Modern tarot reads {card} as the part of you that already knows. The charge you felt seeing it over {subject} is the reading. Name the feeling, find where it lives in your week, and change that one thing." },
    { oldV: "Fate has spoken once. Do not draw again to bargain.",
      oldB: "Etteilla's rule was severe: one question, one card, one judgment. {card} over {subject} is the judgment. Drawing again until the answer pleases you is how the old masters said a reading turns to flattery.",
      newV: "Draw the second card. Dialogue beats decree.",
      newB: "The new masters treat a spread as a conversation: {card} is the opening line about {subject}, not the last word. Ask what it needs, what it fears, and what it is protecting. The story moves when you answer back." }
  ];

  var ELEMENT_PAIRS = {
    "Air|Air": { oldV: "Two winds. The old masters warn of talk without anchor.",
      newV: "Two minds that actually finish each other's sentences. Anchor it with one shared plan." },
    "Air|Earth": { oldV: "Wind over soil: one scatters what the other gathers. A hard lot.",
      newV: "One dreams it, one builds it. The friction is the engine if you assign the jobs." },
    "Air|Fire": { oldV: "Air feeds fire. The old masters call this union fortunate and swift.",
      newV: "Chemistry is easy here; follow-through is the whole assignment." },
    "Air|Water": { oldV: "Wind on water: feeling stirred, never settled. Guard against drift.",
      newV: "One thinks it, one feels it. Translate early and this pair understands everyone else." },
    "Earth|Earth": { oldV: "Soil upon soil. A lasting house, if neither refuses to move.",
      newV: "Stable and loyal, with one shared risk: a rut mistaken for a foundation." },
    "Earth|Fire": { oldV: "Fire on soil: warmth that can scorch the field it means to bless.",
      newV: "One sprints, one budgets. Negotiate pace and you get both speed and staying power." },
    "Earth|Water": { oldV: "Water softens earth, earth gives water shape. The old masters approve.",
      newV: "This works, provided comfort does not quietly replace honesty." },
    "Fire|Fire": { oldV: "Two flames, one hearth. Great heat; the old masters counsel a wide house.",
      newV: "Sparks for days. Somebody has to own the fire safety, and it cannot always be the same one." },
    "Fire|Water": { oldV: "Steam: exciting, and the old masters mark it for burns.",
      newV: "Intensity is the attraction and the risk. Cool-down rules, agreed in advance, save this pair." },
    "Water|Water": { oldV: "Deep answering deep. A fated sympathy, with flood in its nature.",
      newV: "You feel each other fast. Keep one foot on dry land: outside friends, separate rituals." }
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

  /* Doctrine metadata: what each method looks at, what it treats as fixed,
   * and why the interpretations differ. This is the comparison itself. */
  var DOCTRINES = {
    astroOld: {
      doctrine: "Fate, lot, and timing",
      method: "Reads significators, rulers, lots, houses, and seasons. The pattern is treated as allotted by nature; the counsel is timing, endurance, and right action within it."
    },
    astroNew: {
      doctrine: "Pattern and change",
      method: "Reads attachment, learned behaviour, and psychological pattern. The pattern is treated as revisable; the counsel is awareness and a different action."
    },
    tarotOld: {
      doctrine: "Omen and fixed meaning",
      method: "Reads the card as a declared sign with a settled meaning. One question, one card, one judgment; context does not soften the omen."
    },
    tarotNew: {
      doctrine: "Mirror and dialogue",
      method: "Reads the card as a mirror of the querent's inner state. The reaction it stirs is part of the reading, and further cards continue the conversation."
    },
    compatOld: {
      doctrine: "Elements and lot",
      method: "Judges elemental mixture and allotted sympathy first, the people second. The pairing's nature is treated as written before either person speaks."
    },
    compatNew: {
      doctrine: "Patterns in relationship",
      method: "Starts with each person's repeating pattern and attachment habits. The pairing is treated as workable material, not a fixed lot."
    }
  };
  function comparisonFor(kind) {
    if (kind === "card") return {
      difference: "Fixed omen versus living mirror.",
      why: "They differ because the doctrines assign meaning differently: the old tarot masters locate meaning in the card itself, as a sign to obey; modern tarot locates meaning in the encounter between card and querent, as a prompt to interrogate."
    };
    if (kind === "compat") return {
      difference: "Allotted mixture versus learned pattern.",
      why: "They differ because the doctrines start in different places: the old masters weigh the elements and the lot before the people, while modern doctrine starts with each person's habits and asks what can be named and changed."
    };
    return {
      difference: "What is written versus what repeats.",
      why: "They differ because the doctrines ask different questions of the same sky: the old masters ask what was allotted and when it ripens; modern doctrine asks what pattern is repeating and what would change it. Same chart, different method, different interpretation."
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
    var pair, oldMaster, subjectLabel, headline;
    if (sign) {
      var pairs = PAIRS[focus.id];
      pair = pairs[seed % pairs.length];
      oldMaster = OLD_ASTROLOGERS[seed % OLD_ASTROLOGERS.length];
      subjectLabel = sign.name + " · " + focus.label;
      headline = "Two doctrines read " + sign.name + " on " + focus.question + ", compared.";
    } else {
      pair = CARD_PAIRS[seed % CARD_PAIRS.length];
      oldMaster = OLD_TAROT[seed % OLD_TAROT.length];
      subjectLabel = (cardName || "Your card") + (reversed ? " reversed" : "") + " · " + focus.label;
      headline = "Two doctrines read " + (cardName || "your card") + " on " + focus.question + ", compared.";
    }
    var ctx = {
      sign: sign ? sign.name : "you",
      gift: sign ? sign.gift : "seeing clearly",
      shadow: sign ? sign.shadow : "avoiding the plain answer",
      ruler: sign ? sign.ruler : "its ruler",
      element: sign ? sign.element : "your element",
      card: (cardName || "this card") + (reversed ? ", reversed," : ""),
      subject: focus.question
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
      old: {
        label: "Old Masters' Doctrine",
        tradition: "in the tradition of " + oldMaster,
        doctrine: sign ? DOCTRINES.astroOld.doctrine : DOCTRINES.tarotOld.doctrine,
        method: sign ? DOCTRINES.astroOld.method : DOCTRINES.tarotOld.method,
        verdict: fill(pair.oldV, ctx),
        body: fill(pair.oldB, ctx)
      },
      new: {
        label: "Modern Doctrine",
        tradition: sign ? "modern psychological astrology" : "modern tarot",
        doctrine: sign ? DOCTRINES.astroNew.doctrine : DOCTRINES.tarotNew.doctrine,
        method: sign ? DOCTRINES.astroNew.method : DOCTRINES.tarotNew.method,
        verdict: fill(pair.newV, ctx),
        body: fill(pair.newB, ctx)
      },
      comparison: comparisonFor(sign ? "astro" : "card"),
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

  function compatVerdict(signAId, signBId, date) {
    var a = signById(signAId), b = signById(signBId);
    if (!a || !b) return null;
    var key = [a.element, b.element].sort().join("|");
    var pair = ELEMENT_PAIRS[key];
    var seed = hashString([a.id, b.id].sort().join("+") + "|" + validDateKey(date));
    return {
      a: a, b: b, date: validDateKey(date),
      headline: a.name + " + " + b.name + ": two doctrines, compared.",
      old: {
        label: "Old Masters' Doctrine",
        tradition: "in the tradition of " + OLD_ASTROLOGERS[seed % OLD_ASTROLOGERS.length],
        doctrine: DOCTRINES.compatOld.doctrine,
        method: DOCTRINES.compatOld.method,
        verdict: pair.oldV,
        body: a.name + " brings " + a.gift + "; " + b.name + " brings " + b.gift +
          ". The old doctrine judges the elements first and the people second: " +
          a.element + " with " + b.element + " is written before either of you speaks."
      },
      new: {
        label: "Modern Doctrine",
        tradition: "modern psychological astrology",
        doctrine: DOCTRINES.compatNew.doctrine,
        method: DOCTRINES.compatNew.method,
        verdict: pair.newV,
        body: "The modern reading starts with the patterns: " + a.name + " risks " + a.shadow +
          ", and " + b.name + " risks " + b.shadow +
          ". Name those two out loud and most of this pairing's fights lose their script."
      },
      comparison: comparisonFor("compat"),
      /* Both sides are computed from the two signs; nothing public is
       * gated. The recipient's side simply cannot exist until they add
       * their sign, which is the honest mechanic of the send loop. */
      sides: [
        { who: "Sender", signName: a.name, line: a.name + " brings " + a.gift + " — and risks " + a.shadow + "." },
        { who: "Recipient", signName: b.name, line: b.name + " brings " + b.gift + " — and risks " + b.shadow + "." }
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

  /* The email signup is a mailto, labelled as such in the UI. Nothing is stored
   * by this site; the visitor's own email app sends the message, and only
   * if they press send. */
  function waitlistMailto(opts) {
    opts = opts || {};
    var interest = opts.interest === "full-reading"
      ? "the $4.99 one-off Full Masters' Reading"
      : "tomorrow's comparison";
    var subject = opts.interest === "full-reading"
      ? "Fate Daily: $4.99 Full Masters' Reading"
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

  var api = {
    SIGNS: SIGNS, FOCUSES: FOCUSES,
    WAITLIST_EMAIL: WAITLIST_EMAIL, CHECKOUT_URL: CHECKOUT_URL, SITE_HOST: SITE_HOST,
    hashString: hashString, signById: signById, focusById: focusById,
    todayKey: todayKey, verdictFor: verdictFor, compatVerdict: compatVerdict, archetypeFor: archetypeFor,
    parseParams: parseParams, buildUrl: buildUrl,
    verdictShareUrl: verdictShareUrl, compatSendUrl: compatSendUrl,
    waitlistMailto: waitlistMailto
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

  function waitlistHtml(context) {
    return '<div class="waitlist-box">' +
      '<h3>Tomorrow\'s verdict, by email</h3>' +
      '<p class="muted">One verdict a day by email. Want the full depth now? The $4.99 one-off Full Masters\' Reading is personalized to your sign/chart and question and generated instantly on this site after checkout. ' +
      'Honest mechanics: there is no list software behind this yet. The button opens your own email app ' +
      'with a message to ' + WAITLIST_EMAIL + ' — nothing is stored on this site, and you are not added ' +
      'until you press send.</p>' +
      '<p><a class="btn btn-gold" href="' + CHECKOUT_URL + '" data-event="checkout_click">Get the Full Masters\' Reading — $4.99</a></p>' +
      '<p class="tiny">One payment, no subscription or auto-renewal. Secure checkout by Stripe; personalized reading instantly on site, receipt by email.</p>' +
      '<form class="waitlist-form" data-waitlist="' + esc(context) + '">' +
      '<label for="waitlist-email">Your email</label>' +
      '<div class="waitlist-row">' +
      '<input type="email" id="waitlist-email" name="email" autocomplete="email" placeholder="you@example.com" required>' +
      '<button type="submit" class="btn btn-gold" data-event="waitlist_mailto_open">Open email to join</button>' +
      '</div><p class="tiny" aria-live="polite" data-waitlist-note></p></form></div>';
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
      'they land here with ' + esc(sign.name) + ' already filled in — they add their sign and the two doctrines are compared on the pair.</p>' +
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
    if (!opts.keepUrl) {
      try {
        window.history.replaceState(null, "", verdictShareUrl(baseUrl(), v));
      } catch (e) { /* file:// or sandboxed; share buttons still build the URL */ }
    }
    track("verdict_viewed", { sign: v.sign, focus: v.focus, card: v.cardName || undefined, shared: !!opts.shared });
    if (!opts.shared) track("verdict_complete", { sign: v.sign, focus: v.focus, archetype: v.archetype ? v.archetype.label : undefined });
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
    track("compat_verdict_viewed", { from: pair.a.id, to: pair.b.id });
    track("recipient_complete", { from: pair.a.id, to: pair.b.id });
    track("verdict_complete", { sign: pair.b.id, focus: "person", compat: true });
  }

  function renderCompatLanding(app, fromSignId) {
    var from = signById(fromSignId);
    state.compatFrom = fromSignId;
    app.innerHTML =
      '<p class="eyebrow">Someone sent you this</p>' +
      '<h2 class="verdict-headline">A ' + esc(from.name) + ' wants the doctrines compared on the two of you.</h2>' +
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

  function renderEntry(app) {
    if (!state.focus) {
      app.innerHTML =
        '<p class="verdict-step">Step 1 of 2 · What is this about?</p>' +
        '<div class="focus-grid" role="group" aria-label="Choose your question">' +
        FOCUSES.map(function (f) {
          return '<button type="button" class="focus-btn" data-action="focus" data-focus="' + f.id +
            '" data-event="verdict_focus_picked"><strong>' + esc(f.label) + "</strong></button>";
        }).join("") + "</div>";
    } else {
      var focus = focusById(state.focus);
      app.innerHTML =
        '<p class="verdict-step">Step 2 of 2 · ' + esc(focus.label) + ' — pick your sign</p>' +
        '<div class="sign-grid" role="group" aria-label="Pick your sign">' +
        SIGNS.map(function (s) {
          return '<button type="button" class="sign-btn" data-action="sign" data-sign="' + s.id +
            '" data-event="verdict_sign_picked"><strong>' + esc(s.name) + '</strong><span>' + esc(s.dates) + "</span></button>";
        }).join("") + "</div>" +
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
            " Old doctrine: “" + state.verdict.old.verdict + "” Modern doctrine: “" +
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
              text: "Two doctrines, compared on us. Add your sign and see both interpretations:",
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
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          if (noteEl) noteEl.textContent = "Enter a valid email so the message can name it — or just email " + WAITLIST_EMAIL + " directly.";
          return;
        }
        track("capture_intent", { method: "mailto", context: form.getAttribute("data-waitlist") });
        track("waitlist_mailto_open", { context: form.getAttribute("data-waitlist") });
        if (noteEl) noteEl.textContent = "Opening your email app. You are on the list only once you press send there — this site stored nothing.";
        window.location.href = waitlistMailto({
          email: email,
          signName: state.verdict ? state.verdict.signName : null,
          focusLabel: state.verdict ? state.verdict.focusLabel : null,
        });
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
          text: "Two doctrines, compared on us. Add your sign and see both interpretations:",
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

  /* Pricing checkout buttons: live Stripe Payment Link, same tab. */
  function initPricingWaitlist() {
    document.querySelectorAll("[data-checkout-interest]").forEach(function (el) {
      el.setAttribute("href", CHECKOUT_URL);
      el.addEventListener("click", function () {
        track("pay_intent", { interest: el.getAttribute("data-checkout-interest"), price: "$4.99", live: true });
        track("checkout_click", { context: "pricing", interest: el.getAttribute("data-checkout-interest") });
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
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  return api;
});
