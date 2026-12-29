/* Fate Daily — The Ancient Greats: six masters, one chart, one day.
 *
 * For a specific person (natal chart) on a specific day (transits +
 * daily tarot card), this generates side-by-side interpretations in the
 * tradition of each master. These are modern readings written in each
 * master's method and voice — clearly labelled as such in the UI.
 * They are NOT quotations, and no words are put in the masters' mouths.
 *
 * Doctrine used, per master:
 * - Ptolemy (Tetrabiblos, 2nd c.): systematic natural astrology — sect
 *   (day/night chart), benefic/malefic condition, aspect natures,
 *   temperament from element balance. Causes in nature, not omens.
 * - Vettius Valens (Anthologies, 2nd c.): fate and lived cases — Lot of
 *   Fortune, annual profections (age -> profected house and its lord),
 *   time-lords. What the year hands you, shown through example.
 * - Dorotheus of Sidon (1st c., verse manual): houses and elections —
 *   triplicity rulers of the sect light, aspects to the Ascendant,
 *   choosing the right hour/day for an undertaking.
 * - Manilius (Astronomica, 1st c.): astrology as epic poetry — the signs
 *   as fates, the stars as a ordered cosmos. Original verse-like lines.
 * - Abu Ma'shar (9th c.): cycles and conjunctions — planetary periods,
 *   sect, lots, the great rhythm behind a single day.
 * - William Lilly (Christian Astrology, 1647): horary practical judgment
 *   — significators, applying vs separating aspects, reception, a direct
 *   answer and what to do about it.
 *
 * Calculation: astro.js ephemeris (JPL Keplerian elements). Transit
 * applying/separating is computed by comparing orbs today vs tomorrow.
 * Tone scores per master use different weights over the same computed
 * factors, so agreement/disagreement is earned, not scripted.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./astro.js"));
  else root.FateGreats = factory(root.FateAstro);
})(typeof self !== "undefined" ? self : this, function (A) {
  "use strict";
  if (!A) return null;
  function norm360(x) { x = x % 360; return x < 0 ? x + 360 : x; }
  function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }

  var SIGN_RULER = { Aries: "Mars", Taurus: "Venus", Gemini: "Mercury", Cancer: "Moon",
    Leo: "Sun", Virgo: "Mercury", Libra: "Venus", Scorpio: "Mars",
    Sagittarius: "Jupiter", Capricorn: "Saturn", Aquarius: "Saturn", Pisces: "Jupiter" };
  var SIGN_ELEMENT = { Aries: "Fire", Leo: "Fire", Sagittarius: "Fire",
    Taurus: "Earth", Virgo: "Earth", Capricorn: "Earth",
    Gemini: "Air", Libra: "Air", Aquarius: "Air",
    Cancer: "Water", Scorpio: "Water", Pisces: "Water" };
  /* Triplicity rulers (Dorotheus): day / night / participating. */
  var TRIPLICITY = {
    Fire: ["Sun", "Jupiter", "Saturn"], Earth: ["Venus", "Moon", "Mars"],
    Air: ["Saturn", "Mercury", "Jupiter"], Water: ["Venus", "Mars", "Moon"]
  };
  var HOUSE_TOPIC = ["life and body", "money and possessions", "siblings and messages",
    "home and parents", "children and pleasure", "illness and servants",
    "marriage and partners", "death and others' money", "travel and belief",
    "career and honour", "friends and hopes", "enemies and confinement"];
  var ORDINAL = ["first", "second", "third", "fourth", "fifth", "sixth",
    "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth"];
  /* Where each master's method is set out (method sources, never quotations). */
  var SOURCE = {
    ptolemy: "Tetrabiblos, Book I — the natures and qualities of the planets",
    valens: "Anthology, Book IV, chapter 11 — annual profections and the lord of the year",
    dorotheus: "Carmen Astrologicum, Book V — elections and interrogations",
    manilius: "Astronomica, Book II — the twelve places of the chart",
    abumashar: "Great Introduction — natures and dignities; On the Great Conjunctions — the great cycles",
    lilly: "Christian Astrology, Book I — significators and dignities; Book II, chapters XIX–XXI — judgment of questions"
  };
  var BENEFIC = { Venus: 1, Jupiter: 1 }, MALEFIC = { Mars: 1, Saturn: 1 };

  function byName(chart) {
    var m = {}; chart.planets.forEach(function (p) { m[p.name] = p; }); return m;
  }

  /* Sect: Sun above horizon = day chart. Whole-sign houses 7-12 are above. */
  function sectOf(chart) {
    var sun = byName(chart).Sun;
    if (sun.house) return sun.house >= 7 ? "day" : "night";
    return null; // birth time unknown
  }

  function lotOfFortune(chart, sect) {
    if (!chart.ascendant || !sect) return null;
    var p = byName(chart);
    var lon = sect === "day"
      ? norm360(chart.ascendant.lon + p.Moon.lon - p.Sun.lon)
      : norm360(chart.ascendant.lon + p.Sun.lon - p.Moon.lon);
    var signIdx = Math.floor(lon / 30);
    var ascIdx = Math.floor(chart.ascendant.lon / 30);
    return { lon: lon, sign: A.SIGNS[signIdx], formatted: A.formatLon(lon),
      house: ((signIdx - ascIdx + 12) % 12) + 1, ruler: SIGN_RULER[A.SIGNS[signIdx]] };
  }

  /* Annual profection: age in years -> house, profected sign, lord of year. */
  function profection(chart, birthDate, onDate) {
    if (!chart.ascendant) return null;
    var age = onDate.getUTCFullYear() - birthDate.getUTCFullYear();
    var anniv = Date.UTC(onDate.getUTCFullYear(), birthDate.getUTCMonth(), birthDate.getUTCDate());
    if (onDate.getTime() < anniv) age -= 1;
    if (age < 0) return null;
    var house = (age % 12) + 1;
    var ascIdx = Math.floor(chart.ascendant.lon / 30);
    var sign = A.SIGNS[(ascIdx + house - 1) % 12];
    return { age: age, house: house, sign: sign, lord: SIGN_RULER[sign],
      topic: HOUSE_TOPIC[house - 1] };
  }

  function elementBalance(chart) {
    var bal = { Fire: 0, Earth: 0, Air: 0, Water: 0 };
    chart.planets.forEach(function (p) {
      var w = (p.name === "Sun" || p.name === "Moon") ? 2 : 1;
      bal[SIGN_ELEMENT[p.sign]] += w;
    });
    var dominant = Object.keys(bal).sort(function (a, b) { return bal[b] - bal[a]; })[0];
    return { balance: bal, dominant: dominant };
  }

  /* Transit hits for a date, with applying/separating from tomorrow's orbs. */
  function transitHits(chart, dateISO) {
    var p = dateISO.split("-").map(Number);
    var noon = new Date(Date.UTC(p[0], p[1] - 1, p[2], 12));
    var tomorrow = new Date(noon.getTime() + 86400000);
    function hitsAt(when) {
      var lons = A.longitudes(when);
      var transiting = A.PLANETS.map(function (name) {
        return { name: name, glyph: A.GLYPHS[name], lon: lons[name],
          sign: A.signOf(lons[name]), formatted: A.formatLon(lons[name]),
          retrograde: !!(lons._retro && lons._retro[name]) };
      });
      var points = chart.planets.map(function (pl) {
        return { name: pl.name, lon: pl.lon };
      });
      if (chart.ascendant) points.push({ name: "Ascendant", lon: chart.ascendant.lon });
      return { transiting: transiting,
        aspects: A.findAspects(transiting, points, false) };
    }
    var today = hitsAt(noon), tmw = hitsAt(tomorrow);
    var tmwOrb = {};
    tmw.aspects.forEach(function (a) { tmwOrb[a.a + "|" + a.b + "|" + a.aspect] = a.orb; });
    var hits = today.aspects.map(function (a) {
      var key = a.a + "|" + a.b + "|" + a.aspect;
      var applying = tmwOrb[key] == null ? false : tmwOrb[key] < a.orb;
      var quality = { Conjunction: 0.4, Sextile: 0.8, Square: -1, Trine: 1, Opposition: -0.85 }[a.aspect];
      if (a.aspect === "Conjunction") {
        quality = 0.3 + 0.5 * (BENEFIC[a.a] || 0) - 0.6 * (MALEFIC[a.a] || 0);
      }
      var speedW = { Moon: 1.5, Sun: 1.1, Mercury: 1, Venus: 1, Mars: .9,
        Jupiter: .55, Saturn: .55, Uranus: .35, Neptune: .35 }[a.a];
      return { transit: a.a, natal: a.b, aspect: a.aspect, glyph: a.glyph,
        orb: a.orb, applying: applying,
        strength: Math.round(quality * speedW * (1 - a.orb / 9) * 100) / 100 };
    }).sort(function (x, y) { return Math.abs(y.strength) - Math.abs(x.strength); });
    return { noonUtc: noon, transiting: today.transiting, hits: hits,
      moonPhase: A.moonPhase(noon) };
  }

  function toneWord(t) {
    return t >= 1.2 ? "favourable" : t >= 0.35 ? "mildly favourable"
      : t > -0.35 ? "mixed" : t > -1.2 ? "difficult" : "severe";
  }

  /* Six interpretations of the same computed day. Each master weights the
     same factors by his own doctrine; readings cite the actual placements. */
  function interpret(chart, birthDate, dateISO, card, opts) {
    opts = opts || {};
    var p = byName(chart);
    var sect = sectOf(chart);
    var lot = lotOfFortune(chart, sect);
    var prof = profection(chart, birthDate, new Date(dateISO + "T12:00:00Z"));
    var elem = elementBalance(chart);
    var day = transitHits(chart, dateISO);
    var hits = day.hits;
    var top = hits.slice(0, 3);
    var beneficHits = hits.filter(function (h) { return BENEFIC[h.transit] && h.strength > 0; });
    var maleficHits = hits.filter(function (h) { return MALEFIC[h.transit] && h.strength < 0; });
    var moonHit = hits.filter(function (h) { return h.transit === "Moon"; })[0];
    var ascHit = hits.filter(function (h) { return h.natal === "Ascendant"; })[0];
    var applying = hits.filter(function (h) { return h.applying; });
    var separating = hits.filter(function (h) { return !h.applying; });
    var sectLight = sect === "night" ? p.Moon : p.Sun;
    var trip = TRIPLICITY[SIGN_ELEMENT[sectLight.sign]];
    var tripRuler = sect === "night" ? trip[1] : trip[0];
    var ascRuler = chart.ascendant ? SIGN_RULER[chart.ascendant.sign] : null;
    var profHit = prof ? hits.filter(function (h) {
      return h.transit === prof.lord || h.natal === prof.lord;
    })[0] : null;

    /* The buyer's question/focus, when the caller supplies one (the paid
       flow does; the free UI passes nothing). Mapped to its whole-sign
       topic house so every master can address the matter itself, not
       just the day. Without an Ascendant the house has no sign/ruler,
       and the passages say so rather than inventing one. */
    var FOCUS_HOUSE = { person: 7, love: 7, money: 2, career: 10, self: 1 };
    var topicHouse = FOCUS_HOUSE[String(opts.focus || "").toLowerCase()] || null;
    if (!topicHouse && opts.question) {
      var ql = String(opts.question).toLowerCase();
      if (/career|job|work|business|promotion|boss/.test(ql)) topicHouse = 10;
      else if (/money|income|debt|pay|rent|afford/.test(ql)) topicHouse = 2;
      else if (/love|marry|marriage|partner|relationship|come back|return|ex\b/.test(ql)) topicHouse = 7;
      else topicHouse = 1;
    }
    var topic = null;
    if (topicHouse) {
      var tSign = chart.ascendant
        ? A.SIGNS[(Math.floor(chart.ascendant.lon / 30) + topicHouse - 1) % 12] : null;
      var tRulerName = tSign ? SIGN_RULER[tSign] : null;
      topic = { house: topicHouse, label: HOUSE_TOPIC[topicHouse - 1],
        sign: tSign, rulerName: tRulerName,
        ruler: tRulerName ? p[tRulerName] : null,
        hits: tRulerName ? hits.filter(function (h) { return h.natal === tRulerName; }) : [],
        question: opts.question || "", person: opts.person || "" };
    }
    function topicLead() {
      return " On the matter you asked about — " + topic.label + " (the " +
        ORDINAL[topic.house - 1] + " house" + (topic.sign ? " of " + topic.sign : "") + "): ";
    }

    function hitPhrase(h) {
      return "transiting " + h.transit + " " + h.aspect.toLowerCase() +
        " your natal " + h.natal + " (orb " + h.orb.toFixed(1) + "°" +
        (h.applying ? ", applying" : ", separating") + ")";
    }
    function sum(list, w) {
      return list.reduce(function (s, h) { return s + h.strength * (w ? w(h) : 1); }, 0);
    }

    var masters = [];

    /* PTOLEMY — nature, sect, temperament */
    (function () {
      var tone = sum(hits, function (h) {
        // Sect-mates count double: day chart favours Sun/Jupiter/Saturn,
        // night chart Moon/Venus/Mars.
        var sectMate = sect === "day"
          ? ["Sun", "Jupiter", "Saturn"].indexOf(h.transit) >= 0
          : ["Moon", "Venus", "Mars"].indexOf(h.transit) >= 0;
        return sectMate ? 1.6 : 0.8;
      });
      var text = "Yours is a " + (sect || "chart of unknown sect (no birth time)") +
        (sect ? " chart: the " + sectLight.name + " rules the sect from " +
          sectLight.formatted + ". " : ". ") +
        "Your temperament leans " + elem.dominant + " (" +
        Object.keys(elem.balance).map(function (k) { return k + " " + elem.balance[k]; }).join(", ") +
        "), and nature works through that mixture first. " +
        (top.length
          ? "Today the strongest natural causes are " + top.map(hitPhrase).join("; ") + ". "
          : "Today no planet presses your chart within orb; the air is still. ") +
        (beneficHits.length
          ? "The benefics are active in your favour — what is begun in their hours takes root. "
          : "No benefic lends aid today; do not force growth against the season. ") +
        (maleficHits.length
          ? "The malefics mark where the body and temper must be governed, not indulged."
          : "No malefic afflicts you today; the day is yours to use plainly.");
      if (topic) {
        text += topicLead() + (topic.ruler
          ? topic.rulerName + ", who rules that place, stands in " + topic.ruler.sign +
            (topic.ruler.house ? " in your " + ORDINAL[topic.ruler.house - 1] + " house" : "") +
            (topic.ruler.retrograde ? ", retrograde, so its action turns inward and repeats itself" : "") +
            ". By nature " + topic.rulerName + " is " +
            (BENEFIC[topic.rulerName] ? "a benefic, inclined to assist what is begun in measure"
              : MALEFIC[topic.rulerName] ? "a malefic, inclined to test, delay and exact a price"
              : "neutral, taking its colour from the planets that aspect it") +
            " — so judge the matter first by that condition, and only then by the day's weather."
          : "that place cannot be set without a birth time, so its ruler's condition cannot be weighed; the temperament above is the whole of the natural testimony.");
      }
      masters.push({ id: "ptolemy", name: "Ptolemy", work: "Tetrabiblos, 2nd century",
        source: SOURCE.ptolemy,
        method: "Systematic natural astrology: sect, benefics and malefics, temperament",
        tone: tone, reading: text,
        keyFactors: ["Sect: " + (sect || "unknown"), "Temperament: " + elem.dominant,
          "Benefic contacts: " + beneficHits.length, "Malefic contacts: " + maleficHits.length] });
    })();

    /* VALENS — fate, lot, profection, cases */
    (function () {
      var tone = sum(hits) * 0.7 + (profHit ? profHit.strength * 1.4 : 0) +
        (lot && beneficHits.length ? 0.4 : 0);
      var text = (prof
          ? "At " + prof.age + " your profected year falls in the " + prof.house +
            " house, " + prof.sign + " — the year is about " + prof.topic +
            ", and " + prof.lord + ", lord of the year, keeps the accounts. "
          : "Without a birth time the profected year cannot be set; fate keeps that page closed. ") +
        (lot
          ? "Your Lot of Fortune stands at " + lot.formatted + " in the " + lot.house +
            " house, ruled by " + lot.ruler + " — where fortune has repeatedly found you. "
          : "") +
        (profHit
          ? "Today the lord of the year is stirred: " + hitPhrase(profHit) +
            ". In the cases, such days are when the year's theme knocks. Answer it. "
          : "Today the lord of the year is quiet; the day is ordinary thread in the year's cloth. ") +
        (top.length ? "The day's chief testimony is " + hitPhrase(top[0]) +
          ". I have seen this pattern in charts of people at a turning — it rarely passes unnoticed."
          : "No testimony presses today. Even fate rests between chapters.");
      if (topic) {
        text += topicLead() + (prof
          ? (prof.house === topic.house
              ? "this year the profection reaches that very house — the year itself is given to " +
                topic.label + ", and " + prof.lord + ", lord of the year, keeps its accounts. "
              : prof.lord === topic.rulerName
                ? "the lord of the year, " + prof.lord + ", is also the ruler of that place, " +
                  "so the year's allotment runs straight through " + topic.label + ". "
                : "the profected house this year is the " + ORDINAL[prof.house - 1] +
                  ", not the " + ORDINAL[topic.house - 1] + ", so " + topic.label +
                  " moves on the year's schedule, through " + prof.lord + ", not on demand. ")
          : "without a birth time the year's allotment to the house of " + topic.label +
            " cannot be timed; what can be said is by the ruler's condition alone. ") +
          (topic.hits.length
            ? "Today " + hitPhrase(topic.hits[0]) + " — the ruler of that place is stirred, and in the cases such days are when the matter knocks."
            : "Today nothing stirs the ruler of that place; the matter keeps the year's pace, not the day's.");
      }
      masters.push({ id: "valens", name: "Vettius Valens", work: "Anthologies, 2nd century",
        source: SOURCE.valens,
        method: "Fate through lots, annual profections and lived cases",
        tone: tone, reading: text,
        keyFactors: prof ? ["Age " + prof.age + " profection: house " + prof.house + " " + prof.sign,
          "Lord of the year: " + prof.lord,
          lot ? "Lot of Fortune: " + lot.formatted : "Lot needs birth time"]
          : ["Profection needs birth time"] });
    })();

    /* DOROTHEUS — houses, triplicity, elections */
    (function () {
      var tone = sum(hits, function (h) {
        return h.natal === "Ascendant" ? 1.8 : h.transit === tripRuler ? 1.4 : 0.7;
      });
      var text = "The " + sectLight.name + " in " + sectLight.sign + " belongs to the " +
        SIGN_ELEMENT[sectLight.sign] + " triplicity; its " + (sect === "night" ? "night" : "day") +
        " ruler is " + tripRuler + ", and that planet's condition times your undertakings. " +
        (ascHit
          ? "Today " + hitPhrase(ascHit) + " — the Ascendant itself is touched, so the day bears on your body, name and first impressions. "
          : "Nothing aspects your Ascendant today; you may move unnoticed, which is sometimes the best election. ") +
        (moonHit
          ? "The Moon, swift messenger of elections, makes her chief contact as " +
            hitPhrase(moonHit) + ". "
          : "") +
        (tone >= 0.35
          ? "Elect this day for beginning what you intend to last; the rulers consent."
          : tone > -0.35
            ? "Elect only small, reversible things today; keep great beginnings for a stronger hour."
            : "Do not elect this day for beginnings. Finish, repair, and wait for the Moon to change her company.");
      if (topic) {
        var tTone = sum(topic.hits);
        text += topicLead() + (!topic.ruler
          ? "an election for this matter needs the ruler of its place, and that needs a birth time; until then, elect nothing weighty in it."
          : !topic.hits.length
            ? "no planet contacts " + topic.rulerName + ", ruler of that place, today; elect by the Moon instead, and keep the beginning modest."
            : tTone >= 0.35
              ? topic.rulerName + ", ruler of that place, is well contacted today — " + hitPhrase(topic.hits[0]) + ". Elect this day to begin in this matter, and begin cleanly."
              : tTone > -0.35
                ? topic.rulerName + ", ruler of that place, is mixed in its contacts today — " + hitPhrase(topic.hits[0]) + ". Begin only what can be revised."
                : topic.rulerName + ", ruler of that place, is afflicted today — " + hitPhrase(topic.hits[0]) + ". Do not elect this day for this matter; prepare it, and wait.");
      }
      masters.push({ id: "dorotheus", name: "Dorotheus of Sidon", work: "Carmen Astrologicum, 1st century",
        source: SOURCE.dorotheus,
        method: "Houses, triplicity rulers and choosing the right day (elections)",
        tone: tone, reading: text,
        keyFactors: ["Triplicity ruler: " + tripRuler,
          ascHit ? "Ascendant contacted by " + ascHit.transit : "Ascendant untouched",
          moonHit ? "Moon: " + moonHit.aspect + " natal " + moonHit.natal : "Moon quiet"] });
    })();

    /* MANILIUS — poetic cosmos (original lines, not quotations) */
    (function () {
      var tone = sum(hits) * 0.9;
      var moonT = day.transiting[1], sunT = day.transiting[0];
      var text = "Sing of the wheel that turns above one life: your Sun was set in " +
        p.Sun.sign + ", your Moon in " + p.Moon.sign +
        (chart.ascendant ? ", and " + chart.ascendant.sign + " rose to meet your first breath" : "") +
        ". Today the Sun walks " + sunT.sign + " and the Moon " + moonT.sign +
        " under a " + day.moonPhase.name + ", and the ordered stars incline as they must. " +
        (top.length
          ? "Chief among today's signs: " + hitPhrase(top[0]) +
            " — a knot in the great cord, felt in one small life. "
          : "No knot tightens in the cord today; the spheres turn smooth. ") +
        (card ? "And the card drawn for this day, " + card + ", falls like a star into the pattern. " : "") +
        "Man does not command the heavens; he learns their measure, and walks in step.";
      if (topic) {
        text += " And in the weave, the " + ORDINAL[topic.house - 1] + " place — " + topic.label +
          (topic.sign ? ", under " + topic.sign : "") + " — is the knot your question pulls at; its thread runs to " +
          (topic.rulerName || "a ruler the unknown hour hides") +
          ", and where that thread crosses the turning sky, the pattern tightens or loosens for you.";
      }
      masters.push({ id: "manilius", name: "Manilius", work: "Astronomica, 1st century",
        source: SOURCE.manilius,
        method: "The cosmos as epic order: signs as fates, read in verse",
        tone: tone, reading: text,
        keyFactors: ["Sun in " + p.Sun.sign + ", Moon in " + p.Moon.sign,
          "Today: Sun " + sunT.sign + ", Moon " + moonT.sign,
          day.moonPhase.name] });
    })();

    /* ABU MA'SHAR — cycles, conjunctions, periods */
    (function () {
      var slow = hits.filter(function (h) {
        return ["Jupiter", "Saturn", "Uranus", "Neptune"].indexOf(h.transit) >= 0;
      });
      var tone = sum(hits) * 0.5 + sum(slow) * 1.2;
      var text = "A single day is a ripple on long cycles. " +
        (slow.length
          ? "The slow planets speak to your chart today — " +
            slow.slice(0, 2).map(hitPhrase).join("; ") +
            " — and what they begin, they finish over seasons, not hours. "
          : "No slow planet touches your chart today; the great cycles pass overhead without knocking. ") +
        (lot ? "Your Lot of Fortune in " + lot.sign + ", house " + lot.house +
          ", marks where the cycle of fortune has settled in your life. " : "") +
        (prof ? "This year of your life, house " + prof.house + " under " + prof.lord +
          ", is one turn of a twelve-year wheel; judge today by whether it serves that turn. " : "") +
        (tone >= 0.35
          ? "The conjunction of the day with your nativity is harmonious: build, and the cycle carries it."
          : tone > -0.35
            ? "The cycles are neutral today; small deeds, honestly done, compound."
            : "The cycle presses against you today. Endure without spending your strength — periods turn.");
      if (topic) {
        var tSlow = topic.hits.filter(function (h) {
          return ["Jupiter", "Saturn", "Uranus", "Neptune"].indexOf(h.transit) >= 0;
        });
        text += topicLead() + (prof
          ? "within the twelve-year wheel, that place stands " +
            (prof.house === topic.house
              ? "exactly where this year's profection falls — the cycle speaks to it directly this year"
              : ((topic.house - prof.house + 12) % 12) + " places from this year's profected place, so the cycle reaches it " +
                (((topic.house - prof.house + 12) % 12) <= 3 ? "soon and strongly"
                  : ((topic.house - prof.house + 12) % 12) <= 6 ? "in its middle course" : "late in the turn")) + "."
          : "its place in the twelve-year wheel cannot be set without a birth time.") +
          (tSlow.length
            ? " A slow planet presses the ruler of that place today — " + hitPhrase(tSlow[0]) +
              " — so this matter belongs to the long account, not to the day's ledger."
            : "");
      }
      masters.push({ id: "abumashar", name: "Abu Ma'shar", work: "Great Introduction, 9th century",
        source: SOURCE.abumashar,
        method: "Planetary cycles and conjunctions: the long rhythm behind a day",
        tone: tone, reading: text,
        keyFactors: ["Slow-planet contacts: " + slow.length,
          lot ? "Lot of Fortune house " + lot.house : "Lot needs birth time",
          prof ? "Year house " + prof.house : "Year needs birth time"] });
    })();

    /* LILLY — horary judgment, applying aspects, direct answer */
    (function () {
      var tone = sum(applying) * 1.5 + sum(separating) * 0.3;
      var main = applying[0] || top[0];
      var text = "Let us judge the matter plainly. " +
        (ascRuler
          ? "You are signified by " + ascRuler + ", ruler of your Ascendant in " +
            chart.ascendant.sign + ". "
          : "Without a birth time I lack your significator, and judge by the Moon alone. ") +
        (main
          ? "The chief testimony is " + hitPhrase(main) + " — " +
            (main.applying
              ? "applying, so the matter is still coming together and can yet be steered. "
              : "separating, so the matter is already passing; do not chase what is leaving. ")
          : "No aspect perfects today; the matter sleeps. ") +
        (moonHit
          ? "The Moon, co-significator of every question, next perfects her contact by " +
            moonHit.aspect.toLowerCase() + " to your natal " + moonHit.natal + ". "
          : "") +
        (tone >= 0.35
          ? "Judgment: proceed. The applying testimonies favour you, and delay costs more than action."
          : tone > -0.35
            ? "Judgment: proceed with caution, in writing, with witnesses. The testimonies are mixed."
            : "Judgment: do not proceed today. Wait for the Moon to apply to a benefic, then ask again.");
      if (topic) {
        var tApp = topic.hits.filter(function (h) { return h.applying; })[0];
        text += " On your question itself — " + topic.label + ": " +
          (topic.ruler
            ? "the significator of that place is " + topic.rulerName + " in " + topic.ruler.sign +
              (topic.ruler.house ? ", placed in your " + ORDINAL[topic.ruler.house - 1] + " house" : "") + ". "
            : "that place has no set significator without a birth time, so I judge it by the Moon's testimony above. ") +
          (tApp
            ? "It is stirred by " + hitPhrase(tApp) + " — applying, so the matter can still be moved by your hand. Judgment on this point: act, and put the terms in writing."
            : topic.hits.length
              ? "Its contacts today are separating, so the matter is already passing. Judgment on this point: do not chase it; let it return on better testimony."
              : "No testimony perfects upon it today. Judgment on this point: the matter sleeps — ask again when the Moon has changed her company.");
      }
      masters.push({ id: "lilly", name: "William Lilly", work: "Christian Astrology, 1647",
        source: SOURCE.lilly,
        method: "Horary judgment: significators, applying aspects, a direct answer",
        tone: tone, reading: text,
        keyFactors: [ascRuler ? "Significator: " + ascRuler : "No significator (no birth time)",
          "Applying aspects: " + applying.length,
          "Separating aspects: " + separating.length] });
    })();

    masters.forEach(function (m) {
      /* Saturating map so a busy sky cannot pin every master at the rail:
         raw weighted sums centre near +0.8 on typical days (aspect quality
         skews positive), so the curve is recentered there. */
      m.tone = Math.round(2.5 * Math.tanh((m.tone - 0.8) / 3.2) * 100) / 100;
      m.toneWord = toneWord(m.tone);
    });
    var sorted = masters.slice().sort(function (a, b) { return b.tone - a.tone; });
    var avg = masters.reduce(function (s, m) { return s + m.tone; }, 0) / masters.length;
    var spread = sorted[0].tone - sorted[sorted.length - 1].tone;
    var agree = masters.filter(function (m) { return Math.sign(m.tone) === Math.sign(avg) || Math.abs(m.tone) < 0.35; }).length;
    var summary = "The six masters read this day as " + toneWord(avg) + " overall. " +
      sorted[0].name + " is the most favourable (" + sorted[0].toneWord + "), " +
      sorted[sorted.length - 1].name + " the most cautious (" +
      sorted[sorted.length - 1].toneWord + "). " +
      (spread < 0.8
        ? "They largely agree — when Ptolemy's nature, Valens' fate and Lilly's judgment point one way, attend."
        : spread < 1.8
          ? "They split on emphasis, not on facts: the same sky, weighed by sect, by fate, by election, by cycle and by judgment."
          : "They genuinely disagree — the day carries both a gift and a warning, and each master seizes the part his method sees first.") +
      " " + agree + " of 6 lean with the consensus.";

    return { date: dateISO, sect: sect, lot: lot, profection: prof, topic: topic,
      element: elem, transiting: day.transiting, hits: hits.slice(0, 10),
      moonPhase: day.moonPhase, masters: masters,
      consensus: { averageTone: Math.round(avg * 100) / 100, toneWord: toneWord(avg),
        mostFavourable: sorted[0].name, mostCautious: sorted[sorted.length - 1].name,
        spread: Math.round(spread * 100) / 100, summary: summary } };
  }

  return { interpret: interpret, sectOf: sectOf, lotOfFortune: lotOfFortune,
    profection: profection, elementBalance: elementBalance, transitHits: transitHits,
    SIGN_RULER: SIGN_RULER };
});
