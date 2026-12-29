/*
 * forecast.js — the year-ahead reading: twelve computed months.
 *
 * For each month of the requested year this module COMPUTES, from the
 * buyer's natal chart and the real ephemeris (astro.js):
 *   - the month's New Moon: its date, sign, and whole-sign house;
 *   - the Sun's house that month (the solar focus);
 *   - the slow-planet backdrop: Jupiter and Saturn by sign and house;
 *   - the strongest transiting aspects to natal planets (orb-sorted);
 *   - which of those factors touch the buyer's chosen focus house.
 * The theme paragraph for a month is assembled only from those computed
 * factors — planet, sign, house, aspect, orb — never from filler. If the
 * birth time/place is unknown, houses are solar houses counted from the
 * Sun sign and the result says so (houseBasis), the same honesty rule
 * the rest of the site follows.
 */
(function (global) {
  "use strict";

  var MONTHS = ["January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"];
  var TOPIC_HOUSE = { person: 7, love: 7, money: 2, career: 10, self: 1, stability: 2 };
  var HOUSE_TOPIC = {
    1: "identity and initiative", 2: "money and resources", 3: "messages and siblings",
    4: "home and family", 5: "pleasure, children and creative work", 6: "health and daily work",
    7: "partnership and the person in mind", 8: "shared money and debts", 9: "travel, study and belief",
    10: "career and public standing", 11: "friends, hopes and patrons", 12: "rest, retreat and what is hidden"
  };

  function create(Astro) {
    function signIdx(lon) { return Math.floor(((lon % 360) + 360) % 360 / 30); }
    function houseOf(lon, ascIdx) { return ((signIdx(lon) - ascIdx + 12) % 12) + 1; }

    function newMoonCrossing(loDate, hiDate) {
      var lo = loDate.getTime(), hi = hiDate.getTime();
      for (var i = 0; i < 24; i++) {
        var mid = new Date((lo + hi) / 2);
        var e = ((Astro.longitudes(mid).Moon - Astro.longitudes(mid).Sun) % 360 + 360) % 360;
        if (e > 180) lo = mid.getTime(); else hi = mid.getTime();
      }
      var exact = new Date(hi);
      var lons = Astro.longitudes(exact);
      return { date: exact, lon: lons.Sun, sign: Astro.signOf(lons.Sun) };
    }

    function newMoonOf(year, monthIdx) {
      /* Scan a window around the month for elongation wraps (a New Moon
       * can fall on the 29th–31st, or straddle a boundary). Take the
       * crossing inside the month; if none lands inside it, take the one
       * nearest the month's midpoint — every month gets its true
       * governing lunation, never an invented date. */
      var start = new Date(Date.UTC(year, monthIdx, 1, 12, 0, 0));
      var mid = new Date(Date.UTC(year, monthIdx, 15, 12, 0, 0));
      var crossings = [];
      var prev = null, prevDay = null;
      for (var off = -3; off <= 34; off++) {
        var date = new Date(start.getTime() + off * 86400000);
        var elong = ((Astro.longitudes(date).Moon - Astro.longitudes(date).Sun) % 360 + 360) % 360;
        if (prev !== null && elong < prev - 180) crossings.push(newMoonCrossing(prevDay, date));
        prev = elong; prevDay = date;
      }
      if (!crossings.length) return null;
      var inMonth = crossings.filter(function (c) { return c.date.getUTCMonth() === monthIdx && c.date.getUTCFullYear() === year; });
      if (inMonth.length) return inMonth[0];
      crossings.sort(function (a, b) {
        return Math.abs(a.date - mid) - Math.abs(b.date - mid);
      });
      return crossings[0];
    }

    function computeForecast(natal, year, focus) {
      var sun = null;
      (natal.planets || []).forEach(function (p) { if (p.name === "Sun") sun = p; });
      var ascIdx, houseBasis;
      if (natal.ascendant) {
        ascIdx = signIdx(natal.ascendant.lon);
        houseBasis = "Whole-sign houses from your Ascendant (" + natal.ascendant.sign + " rising)";
      } else if (sun) {
        ascIdx = signIdx(sun.lon);
        houseBasis = "Solar houses from your Sun sign (" + sun.sign + ") — birth time or place not supplied, so houses are counted from the Sun";
      } else {
        return null;
      }
      var focusHouse = TOPIC_HOUSE[String(focus || "").toLowerCase()] || null;

      var months = MONTHS.map(function (label, m) {
        var mid = new Date(Date.UTC(year, m, 15, 12, 0, 0));
        var lons = Astro.longitudes(mid);
        var nm = newMoonOf(year, m);
        var tr = Astro.transits(natal, mid);
        var aspects = (tr.aspects || []).slice(0, 3).map(function (a) {
          return {
            transit: a.a, natal: a.b,
            aspect: a.aspect, orb: Math.round(a.orb * 10) / 10,
            transitHouse: houseOf(lons[a.a], ascIdx)
          };
        });
        var backdrop = ["Jupiter", "Saturn"].map(function (name) {
          return { planet: name, sign: Astro.signOf(lons[name]), house: houseOf(lons[name], ascIdx), retrograde: !!(lons._retro && lons._retro[name]) };
        });
        var sunHouse = houseOf(lons.Sun, ascIdx);
        var nmHouse = nm ? houseOf(nm.lon, ascIdx) : null;

        var focusHits = [];
        if (focusHouse) {
          if (nmHouse === focusHouse) focusHits.push("the New Moon falls in your focus house (" + focusHouse + ")");
          backdrop.forEach(function (b) { if (b.house === focusHouse) focusHits.push(b.planet + " transits your focus house (" + focusHouse + ")"); });
          aspects.forEach(function (a) { if (a.transitHouse === focusHouse) focusHits.push("transiting " + a.transit + " crosses your focus house (" + focusHouse + ")"); });
          if (sunHouse === focusHouse) focusHits.push("the Sun lights your focus house (" + focusHouse + ")");
        }

        var parts = [];
        parts.push("New Moon in " + (nm ? nm.sign : "—") + " in your " + nmHouse + ordinal(nmHouse) +
          " house (" + HOUSE_TOPIC[nmHouse] + ") on " + (nm ? nm.date.getUTCDate() + " " + label : "—") +
          ": the month's seed is planted there.");
        parts.push("The Sun moves through your " + sunHouse + ordinal(sunHouse) + " house (" + HOUSE_TOPIC[sunHouse] + ").");
        backdrop.forEach(function (b) {
          parts.push(b.planet + " in " + b.sign + " works your " + b.house + ordinal(b.house) + " house (" + HOUSE_TOPIC[b.house] + ")" + (b.retrograde ? ", retrograde" : "") + ".");
        });
        if (aspects.length) {
          var a0 = aspects[0];
          parts.push("Strongest contact: transiting " + a0.transit + " " + a0.aspect + " your natal " + a0.natal +
            " (orb " + a0.orb + "°), timed to mid-month.");
        }
        if (focusHouse) {
          parts.push(focusHits.length
            ? "For your chosen focus — " + HOUSE_TOPIC[focusHouse] + " — this month touches it directly: " + focusHits.join("; ") + "."
            : "For your chosen focus — " + HOUSE_TOPIC[focusHouse] + " — no major factor lands in that house this month; the month's weight falls on " + HOUSE_TOPIC[nmHouse] + " instead.");
        }

        return {
          month: m + 1, label: label + " " + year,
          newMoon: nm ? { dateISO: nm.date.toISOString().slice(0, 10), sign: nm.sign, house: nmHouse } : null,
          sunHouse: sunHouse, backdrop: backdrop, aspects: aspects,
          focusHouse: focusHouse, focusHits: focusHits,
          theme: parts.join(" ")
        };
      });

      return { year: year, houseBasis: houseBasis, months: months };
    }

    function ordinal(n) {
      return n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th";
    }

    return { computeForecast: computeForecast, TOPIC_HOUSE: TOPIC_HOUSE, HOUSE_TOPIC: HOUSE_TOPIC, MONTHS: MONTHS };
  }

  var api = null;
  if (typeof module !== "undefined" && module.exports) {
    api = create(require("./astro.js"));
    module.exports = api;
  } else if (global.FateAstro || global.Astro) {
    /* astro.js publishes its API as FateAstro — it never set a bare
     * `Astro` global. Checking only for that name left FateForecast
     * undefined in the browser, so the paid page's 12-month forecast
     * silently came out empty (Perplexity verification, Dec 29), while
     * the Node tests — which use the require() branch above — passed. */
    api = create(global.FateAstro || global.Astro);
  }
  if (api) global.FateForecast = api;
})(typeof window !== "undefined" ? window : globalThis);
