/* Fate Daily — person-vs-person comparison (synastry) + day-by-day alignment.
 *
 * Built on astro.js (JPL Keplerian ephemeris, in-browser, no API).
 *
 * What is computed, per pair of natal charts:
 * - Synastry aspects: every planet of person A aspecting every planet of
 *   person B (conjunction/sextile/square/trine/opposition, same orbs as
 *   natal work), plus Ascendant/Midheaven contacts when birth times known.
 * - Composite midpoints: the midpoint longitude of each same-planet pair
 *   (composite-chart style), with sign.
 * - Area scores (Love, Communication, Money, Tension, Harmony, Overall):
 *   a transparent weighted sum over synastry aspects. Each aspect
 *   contributes quality x planet-pair weight x exactness (1 - orb/maxOrb).
 *   Scores are mapped through a saturating curve to 5..98 so no single
 *   aspect can max or zero a score. This is an interpretive scoring model
 *   over real computed positions — the positions are astronomy, the
 *   weights are Fate Daily's editorial model, documented here.
 * - Day-by-day: for any calendar date, transiting planets (computed for
 *   12:00 UTC that day) aspecting BOTH natal charts. The day's score is
 *   the pair's baseline overall, shifted by that day's transit contacts
 *   to either chart, with per-area sub-scores and a reading naming the
 *   strongest contacts. The transiting Moon moves ~13°/day, so scores
 *   genuinely differ day to day; slow planets give the week's weather.
 *
 * Accuracy inherits astro.js: planets typically arcminutes to ~1°,
 * Moon ~0.3°, Ascendant ~1° per 4 minutes of birth-time error.
 * Unknown birth time -> noon chart, angles omitted, Moon may be off ~6°.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./astro.js"));
  else root.FateSynastry = factory(root.FateAstro);
})(typeof self !== "undefined" ? self : this, function (A) {
  "use strict";
  if (!A) return null;

  function norm360(x) { x = x % 360; return x < 0 ? x + 360 : x; }
  function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }

  /* Midpoint on the shorter arc (composite-chart convention). */
  function midpoint(a, b) {
    var diff = ((norm360(b) - norm360(a) + 540) % 360) - 180;
    return norm360(a + diff / 2);
  }

  var PLANET_WEIGHT = { Sun: 1.4, Moon: 1.4, Mercury: 1.0, Venus: 1.3, Mars: 1.2,
    Jupiter: 0.55, Saturn: 0.85, Uranus: 0.3, Neptune: 0.3, Ascendant: 1.2, Midheaven: 0.8 };
  /* Aspect quality: + flowing, - friction. Conjunction depends on planets. */
  var ASPECT_QUALITY = { Conjunction: 0.55, Sextile: 0.8, Square: -1.0, Trine: 1.0, Opposition: -0.85 };
  var BENEFIC = { Venus: 1, Jupiter: 1, Sun: 0.5, Moon: 0.5 };
  var MALEFIC = { Mars: 1, Saturn: 1, Uranus: 0.5 };

  var AREAS = {
    love:          { label: "Love",          planets: ["Venus", "Mars", "Moon", "Sun"] },
    communication: { label: "Communication", planets: ["Mercury", "Sun", "Moon"] },
    money:         { label: "Money",         planets: ["Venus", "Jupiter", "Saturn"] },
    harmony:       { label: "Harmony",       planets: null }, // all, flowing aspects
    tension:       { label: "Tension",       planets: null }  // all, friction aspects
  };

  function maxOrbFor(asp) {
    // Mirrors astro.js findAspects orb policy for non-luminary pairs.
    var base = { Conjunction: 8, Sextile: 4, Square: 6, Trine: 6, Opposition: 8 }[asp.aspect];
    return (asp.a === "Sun" || asp.a === "Moon" || asp.b === "Sun" || asp.b === "Moon")
      ? base : Math.max(3, base - 2);
  }

  /* Signed strength of one aspect: quality x weights x exactness. */
  function aspectStrength(asp) {
    var q = ASPECT_QUALITY[asp.aspect];
    if (asp.aspect === "Conjunction") {
      var ben = (BENEFIC[asp.a] || 0) + (BENEFIC[asp.b] || 0);
      var mal = (MALEFIC[asp.a] || 0) + (MALEFIC[asp.b] || 0);
      q = 0.35 + 0.45 * ben - 0.55 * mal; // Venus conj Jupiter glows; Mars conj Saturn grinds
    }
    var exact = clamp(1 - asp.orb / maxOrbFor(asp), 0.05, 1);
    var w = Math.sqrt((PLANET_WEIGHT[asp.a] || 0.7) * (PLANET_WEIGHT[asp.b] || 0.7));
    /* Generational discount: same slow planet conjunct in both charts is
       mostly shared birth era, not personal chemistry. */
    if (asp.a === asp.b && ["Jupiter","Saturn","Uranus","Neptune"].indexOf(asp.a) >= 0) w *= 0.35;
    return q * w * (0.35 + 0.65 * exact);
  }

  function toScore(raw, scale) {
    // Saturating map: raw 0 -> 50, large |raw| -> approaches 5 / 98.
    return Math.round(clamp(50 + 48 * Math.tanh(raw / scale), 5, 98));
  }

  function chartPoints(chart) {
    var pts = chart.planets.map(function (p) { return { name: p.name, glyph: p.glyph, lon: p.lon }; });
    if (chart.ascendant) pts.push({ name: "Ascendant", glyph: "ASC", lon: chart.ascendant.lon });
    if (chart.midheaven) pts.push({ name: "Midheaven", glyph: "MC", lon: chart.midheaven.lon });
    return pts;
  }

  var ASPECT_READING = {
    Conjunction: "fused — you feel this in each other immediately",
    Sextile: "an easy opening — it works when you reach for it",
    Square: "friction that forces growth — sparks, and arguments",
    Trine: "natural flow — this part of you just fits",
    Opposition: "a pull across the table — magnetic, and a mirror"
  };
  var PLANET_THEME = {
    Sun: "identity", Moon: "feelings", Mercury: "mind and talk", Venus: "love and taste",
    Mars: "desire and drive", Jupiter: "growth and luck", Saturn: "commitment and lessons",
    Uranus: "surprise and freedom", Neptune: "dreams and illusion",
    Ascendant: "first impression", Midheaven: "direction and reputation"
  };

  function synastry(chartA, chartB, nameA, nameB) {
    nameA = nameA || "You"; nameB = nameB || "Them";
    var aspects = A.findAspects(chartPoints(chartA), chartPoints(chartB), false)
      .map(function (asp) {
        var s = aspectStrength(asp);
        return { a: asp.a, b: asp.b, aspect: asp.aspect, glyph: asp.glyph,
          orb: asp.orb, strength: Math.round(s * 100) / 100,
          reading: nameA + "'s " + asp.a + " (" + PLANET_THEME[asp.a] + ") " +
            asp.aspect.toLowerCase() + " " + nameB + "'s " + asp.b +
            " (" + PLANET_THEME[asp.b] + ") — " + ASPECT_READING[asp.aspect] + "." };
      })
      .sort(function (x, y) { return Math.abs(y.strength) - Math.abs(x.strength); });

    var raw = { love: 0, communication: 0, money: 0, harmony: 0, tension: 0, overall: 0 };
    aspects.forEach(function (asp) {
      var s = asp.strength;
      raw.overall += s;
      if (s > 0) raw.harmony += s; else raw.tension += -s;
      Object.keys(AREAS).forEach(function (key) {
        var planets = AREAS[key].planets;
        if (planets && (planets.indexOf(asp.a) >= 0 || planets.indexOf(asp.b) >= 0)) raw[key] += s;
      });
    });
    /* Centers/scales calibrated on 300 random similar-age chart pairs so a typical pair
       scores ~50 in every area and the 10th–90th percentile spans roughly
       25–80 instead of saturating at 98. */
    var scores = {
      love: toScore(raw.love - 0.7, 3.6),
      communication: toScore(raw.communication - 0.6, 3.3),
      money: toScore(raw.money - 0.4, 2.9),
      harmony: toScore(raw.harmony - 7.3, 3.2),
      tension: toScore(raw.tension - 6.1, 3.2),   // high = more friction, not "better"
      overall: toScore(raw.overall - 1.0, 4.2)
    };

    var byNameB = {};
    chartB.planets.forEach(function (p) { byNameB[p.name] = p; });
    var composite = chartA.planets.map(function (p) {
      var lon = midpoint(p.lon, byNameB[p.name].lon);
      return { name: p.name, glyph: p.glyph, lon: lon,
        sign: A.signOf(lon), formatted: A.formatLon(lon) };
    });

    return { nameA: nameA, nameB: nameB, aspects: aspects, scores: scores,
      composite: composite, raw: raw };
  }

  /* ---- Day-by-day ---- */
  var TRANSIT_THEME = {
    Sun: "vitality and focus", Moon: "the emotional weather", Mercury: "talk and messages",
    Venus: "affection and ease", Mars: "heat and urgency", Jupiter: "generosity and opening",
    Saturn: "weight and honesty", Uranus: "a sudden turn", Neptune: "softness and fog"
  };

  function dayAlignment(chartA, chartB, base, dateISO) {
    var parts = dateISO.split("-").map(Number);
    var noonUtc = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12, 0));
    var lons = A.longitudes(noonUtc);
    var transiting = A.PLANETS.map(function (name) {
      return { name: name, glyph: A.GLYPHS[name], lon: lons[name],
        sign: A.signOf(lons[name]), formatted: A.formatLon(lons[name]),
        retrograde: !!(lons._retro && lons._retro[name]) };
    });

    var hits = [];
    [[chartA, base.nameA], [chartB, base.nameB]].forEach(function (pair) {
      A.findAspects(transiting, chartPoints(pair[0]), false).forEach(function (asp) {
        // Transiting planet a -> natal planet b of this person.
        var s = aspectStrength(asp);
        // Fast movers define the day; slow movers are background weather.
        var speedW = { Moon: 1.5, Sun: 1.1, Mercury: 1.0, Venus: 1.0, Mars: 0.9,
          Jupiter: 0.55, Saturn: 0.55, Uranus: 0.35, Neptune: 0.35 }[asp.a];
        hits.push({ transit: asp.a, natal: asp.b, person: pair[1],
          aspect: asp.aspect, glyph: asp.glyph, orb: asp.orb,
          strength: Math.round(s * speedW * 100) / 100 });
      });
    });
    hits.sort(function (x, y) { return Math.abs(y.strength) - Math.abs(x.strength); });

    var shift = { overall: 0, love: 0, communication: 0, money: 0, harmony: 0, tension: 0 };
    hits.forEach(function (h) {
      shift.overall += h.strength;
      if (h.strength > 0) shift.harmony += h.strength; else shift.tension += -h.strength;
      Object.keys(AREAS).forEach(function (key) {
        var planets = AREAS[key].planets;
        if (planets && (planets.indexOf(h.transit) >= 0 || planets.indexOf(h.natal) >= 0)) {
          shift[key] += h.strength;
        }
      });
    });
    function dayScore(area, scale) {
      return Math.round(clamp(base.scores[area] + 17 * Math.tanh(shift[area] / scale), 3, 99));
    }
    var scores = {
      overall: dayScore("overall", 7.5),
      love: dayScore("love", 5.5),
      communication: dayScore("communication", 5.0),
      money: dayScore("money", 4.2),
      harmony: dayScore("harmony", 6.0),
      tension: dayScore("tension", 5.5)
    };

    var top = hits.slice(0, 3);
    var reading;
    if (!top.length) {
      reading = "A quiet sky over both charts. Nothing exact — the day runs on your baseline chemistry.";
    } else {
      reading = top.map(function (h) {
        var tone = h.strength >= 0 ? "opens" : "presses on";
        return "Transiting " + h.transit + " (" + TRANSIT_THEME[h.transit] + ") " +
          h.aspect.toLowerCase() + " " + h.person + "'s " + h.natal + " — it " + tone +
          " " + PLANET_THEME[h.natal] + " (orb " + h.orb.toFixed(1) + "°).";
      }).join(" ");
    }
    var verdict = scores.overall >= 75 ? "A day that pulls you together."
      : scores.overall >= 60 ? "Warm, with the wind at your backs."
      : scores.overall >= 45 ? "Mixed weather — workable if you talk."
      : scores.overall >= 32 ? "Friction day. Choose words like they cost money."
      : "A hard alignment. Give each other room and revisit tomorrow.";

    var weekday = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"]
      [new Date(Date.UTC(parts[0], parts[1] - 1, parts[2])).getUTCDay()];
    return { date: dateISO, weekday: weekday, scores: scores, verdict: verdict,
      reading: reading, hits: hits.slice(0, 8), transiting: transiting,
      moonPhase: A.moonPhase(noonUtc) };
  }

  function addDaysISO(dateISO, n) {
    var p = dateISO.split("-").map(Number);
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
    return d.toISOString().slice(0, 10);
  }

  function dailyRange(chartA, chartB, base, startISO, days) {
    days = clamp(days == null || isNaN(days) ? 7 : Math.round(days), 1, 30);
    var out = [];
    for (var i = 0; i < days; i++) {
      out.push(dayAlignment(chartA, chartB, base, addDaysISO(startISO, i)));
    }
    var best = out[0], hardest = out[0];
    out.forEach(function (d) {
      if (d.scores.overall > best.scores.overall) best = d;
      if (d.scores.overall < hardest.scores.overall) hardest = d;
    });
    return { days: out, best: best, hardest: hardest };
  }

  return { synastry: synastry, dayAlignment: dayAlignment, dailyRange: dailyRange,
    midpoint: midpoint, aspectStrength: aspectStrength, AREAS: AREAS };
});
