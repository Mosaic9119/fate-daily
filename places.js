/* Fate Daily — shared birthplace table + timezone conversion.
 * Single source of truth for the preset cities and the DST-correct
 * local-time -> UTC conversion, consumed by chart.js, greats-ui.js,
 * compare.js and paid.js. Previously each file carried its own copy of
 * the table (and paid.js never read the city selects at all, which lost
 * the visitor's birthplace between the free chart and checkout).
 * The gazetteer registered from gazetteer.js (see registerGazetteer
 * below) extends this same module — one source of truth, two depths:
 * the 15 presets for the pickers, ~38k GeoNames places behind the
 * free-text birthplace fields.
 * Rows: [name, latitude, longitude, IANA timezone]; the last row is the
 * "custom place" sentinel (nulls) whose values come from free inputs. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.FatePlaces = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var CITIES = [
    ["Fargo, ND", 46.8772, -96.7898, "America/Chicago"],
    ["Minneapolis, MN", 44.9778, -93.2650, "America/Chicago"],
    ["Chicago, IL", 41.8781, -87.6298, "America/Chicago"],
    ["San Antonio, TX", 29.4241, -98.4936, "America/Chicago"],
    ["Houston, TX", 29.7604, -95.3698, "America/Chicago"],
    ["Dallas, TX", 32.7767, -96.7970, "America/Chicago"],
    ["New York, NY", 40.7128, -74.0060, "America/New_York"],
    ["Atlanta, GA", 33.7490, -84.3880, "America/New_York"],
    ["Miami, FL", 25.7617, -80.1918, "America/New_York"],
    ["Denver, CO", 39.7392, -104.9903, "America/Denver"],
    ["Phoenix, AZ", 33.4484, -112.0740, "America/Phoenix"],
    ["Los Angeles, CA", 34.0522, -118.2437, "America/Los_Angeles"],
    ["San Francisco, CA", 37.7749, -122.4194, "America/Los_Angeles"],
    ["Seattle, WA", 47.6062, -122.3321, "America/Los_Angeles"],
    ["London, UK", 51.5074, -0.1278, "Europe/London"],
    ["Custom place (enter coordinates)", null, null, null]
  ];

  /* UTC offset (ms) of an IANA timezone at an instant, via Intl. */
  function tzOffsetMs(tz, date) {
    var parts = new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit",
      day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit"
    }).formatToParts(date);
    var o = {};
    parts.forEach(function (p) { o[p.type] = Number(p.value); });
    return Date.UTC(o.year, o.month - 1, o.day, o.hour, o.minute, o.second) - date.getTime();
  }
  /* Local wall-clock in tz -> UTC instant (handles DST incl. historical). */
  function localToUtc(y, mo, d, h, mi, tz) {
    var guess = Date.UTC(y, mo - 1, d, h, mi);
    var off = tzOffsetMs(tz, new Date(guess));
    var utc = guess - off;
    off = tzOffsetMs(tz, new Date(utc)); // refine across DST boundaries
    return new Date(guess - off);
  }

  function numOrNull(v) {
    if (v === "" || v == null) return null;
    var n = parseFloat(v);
    return isFinite(n) ? n : null;
  }

  /* Resolve a city <select> value (an index into CITIES, as the string the
   * DOM hands back) plus the custom-place inputs into one place record:
   *   preset -> { name, lat, lon, tz, offsetHours: null }
   *   custom -> { name, lat, lon, tz: "", offsetHours } or null if the
   *             entered coordinates are missing/out of range.
   * Unknown/blank select values resolve to the first preset (the selects
   * are always populated with Fargo first), never to 0/0/0. */
  function resolvePlace(selectValue, custom) {
    custom = custom || {};
    var idx = parseInt(selectValue, 10);
    if (!isFinite(idx) || idx < 0 || idx >= CITIES.length) idx = 0;
    var c = CITIES[idx];
    if (c[3]) return { name: c[0], lat: c[1], lon: c[2], tz: c[3], offsetHours: null };
    var lat = numOrNull(custom.lat), lon = numOrNull(custom.lon),
      off = numOrNull(custom.offsetHours);
    if (lat == null || lon == null || off == null ||
        Math.abs(lat) > 90 || Math.abs(lon) > 180 || Math.abs(off) > 14) return null;
    return { name: "Custom place", lat: lat, lon: lon, tz: "", offsetHours: off };
  }

  var CUSTOM_INDEX = CITIES.length - 1;

  /* Place-name matching is forgiving about how a member types a
   * place. The strict === lookup dropped a real place silently:
   * Mosaic, signing up on his own phone (Dec 31, 2026), typed
   * "San Antonio, Tx" into the birthplace field; the table spells
   * it "San Antonio, TX", so the saved place matched nothing and
   * the chart prefill skipped it — text into a void. The normal
   * form: trimmed, whitespace collapsed, commas/periods ignored,
   * case folded. "San Antonio, Tx", "san antonio tx" and
   * "San Antonio, TX" are the same name here. */
  function normalizePlaceName(name) {
    var s = String(name == null ? "" : name);
    if (typeof s.normalize === "function") {
      s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    }
    s = s.toLowerCase().replace(/[.,]/g, " ").replace(/\s+/g, " ").trim();
    /* A full US state name in the region slot is the abbreviation
     * the tables use: "Chicago, Illinois" is "Chicago, IL"
     * (Perplexity's phone test, Jan 1, 2027 — only the abbreviated
     * form resolved, the spelled-out state was rejected). The swap
     * runs inside the normal form itself, so the typed text and
     * every table key pass through the same fold and keep agreeing
     * with each other — gazetteer rows are keyed by this function
     * at registration. Longest names first, so "north dakota"
     * folds before any shorter suffix can. */
    for (var i = 0; i < STATE_NAME_KEYS.length; i++) {
      var full = STATE_NAME_KEYS[i][0], abbr = STATE_NAME_KEYS[i][1];
      if (s === full) { s = abbr; break; }
      if (s.length > full.length && s.slice(s.length - full.length - 1) === " " + full) {
        s = s.slice(0, s.length - full.length) + abbr;
        break;
      }
    }
    return s;
  }

  /* Full US state names -> the USPS abbreviations the place
   * tables are spelled with, in already-normalized form. */
  var STATE_NAME_KEYS = [
    ["district of columbia", "dc"], ["north carolina", "nc"],
    ["south carolina", "sc"], ["north dakota", "nd"],
    ["south dakota", "sd"], ["new hampshire", "nh"],
    ["new jersey", "nj"], ["new mexico", "nm"], ["new york", "ny"],
    ["rhode island", "ri"], ["west virginia", "wv"],
    ["massachusetts", "ma"], ["pennsylvania", "pa"],
    ["mississippi", "ms"], ["connecticut", "ct"], ["california", "ca"],
    ["washington", "wa"], ["louisiana", "la"], ["tennessee", "tn"],
    ["wisconsin", "wi"], ["minnesota", "mn"], ["virginia", "va"],
    ["arkansas", "ar"], ["illinois", "il"], ["michigan", "mi"],
    ["nebraska", "ne"], ["oklahoma", "ok"], ["colorado", "co"],
    ["delaware", "de"], ["kentucky", "ky"], ["missouri", "mo"],
    ["montana", "mt"], ["vermont", "vt"], ["wyoming", "wy"],
    ["alabama", "al"], ["arizona", "az"], ["florida", "fl"],
    ["georgia", "ga"], ["indiana", "in"], ["maryland", "md"],
    ["nevada", "nv"], ["oregon", "or"], ["hawaii", "hi"],
    ["kansas", "ks"], ["maine", "me"], ["texas", "tx"],
    ["utah", "ut"], ["iowa", "ia"], ["ohio", "oh"], ["idaho", "id"],
    ["alaska", "ak"]
  ];

  /* Resolve a typed or saved place name to a preset row, or null
   * when it names nothing the table knows. The custom sentinel is
   * not a place and never resolves. The returned name is the
   * table's own spelling — the name the chart selects. */
  function resolveByName(name) {
    var want = normalizePlaceName(name);
    if (!want) return null;
    for (var i = 0; i < CITIES.length; i++) {
      if (i === CUSTOM_INDEX) continue;
      if (normalizePlaceName(CITIES[i][0]) === want) {
        var c = CITIES[i];
        return { index: i, name: c[0], lat: c[1], lon: c[2], tz: c[3] };
      }
    }
    return null;
  }

  /* Index of a saved placeName in CITIES (for re-selecting it in a
   * form), or -1 when it is not a preset. Forgiving in the same way
   * resolveByName is, so a loosely typed name still finds its row.
   * The chart page's own picker never uses this: it works from the
   * select's index through resolvePlace, which is unchanged. */
  function indexOfName(name) {
    var r = resolveByName(name);
    return r ? r.index : -1;
  }

  /* ---------- the gazetteer (the long tail past the 15 presets) ----------
   * The presets above are the curated table, but a member can be
   * born anywhere (Mosaic's follow-up, Dec 31, 2026: "What about
   * everyone else?"). gazetteer.js — generated from GeoNames
   * (CC BY 4.0) by scripts/build-gazetteer.js: every US place of
   * 5,000+ people and every world city of 15,000+, each with
   * coordinates and an IANA timezone — registers its rows here.
   * It is bundled and lazy-loaded (ensureGazetteer), never a
   * per-lookup network call and never an API key. Rows arrive in
   * population order, which is the suggestion ranking. A stored
   * birthplace string is a KEY into this one shared table: the
   * same display name resolves to the same coordinates on every
   * device, because the table ships with the site. */
  var gazetteer = null; /* { names, keys, lats, lons, tzs } */
  function registerGazetteer(data) {
    if (!data || typeof data.text !== "string" || !data.tz) return false;
    var names = [], keys = [], lats = [], lons = [], tzs = [];
    var lines = data.text.split("\n");
    for (var i = 0; i < lines.length; i++) {
      if (!lines[i]) continue;
      var f = lines[i].split("\t");
      if (f.length < 4) continue;
      names.push(f[0]);
      keys.push(normalizePlaceName(f[0]));
      lats.push(parseFloat(f[1]));
      lons.push(parseFloat(f[2]));
      tzs.push(data.tz[Number(f[3])] || "");
    }
    gazetteer = { names: names, keys: keys, lats: lats, lons: lons, tzs: tzs };
    return true;
  }
  function gazetteerCount() { return gazetteer ? gazetteer.names.length : 0; }
  function gazetteerRow(i) {
    return { name: gazetteer.names[i], lat: gazetteer.lats[i],
      lon: gazetteer.lons[i], tz: gazetteer.tzs[i], preset: false };
  }

  /* Suggestions for a birthplace field, best first: the curated
   * presets that match, then gazetteer places in population order.
   * A query matches when the normalized place name starts with it
   * ("san antonio", "valley city nd", "reykjavik" all match their
   * display names' normal forms). */
  function searchPlaces(query, limit) {
    var q = normalizePlaceName(query);
    var out = [];
    if (!q) return out;
    limit = limit || 8;
    for (var i = 0; i < CITIES.length && out.length < limit; i++) {
      if (i === CUSTOM_INDEX) continue;
      if (normalizePlaceName(CITIES[i][0]).indexOf(q) === 0) {
        out.push({ name: CITIES[i][0], lat: CITIES[i][1], lon: CITIES[i][2],
          tz: CITIES[i][3], preset: true });
      }
    }
    if (gazetteer) {
      for (var j = 0; j < gazetteer.keys.length && out.length < limit; j++) {
        if (gazetteer.keys[j].indexOf(q) === 0 &&
            !out.some(function (p) { return p.name === gazetteer.names[j]; })) {
          out.push(gazetteerRow(j));
        }
      }
    }
    return out;
  }

  /* Resolve a typed or saved birthplace to a real place with
   * coordinates: a preset (forgivingly) or an exact gazetteer
   * display name. Returns null when it names nothing the tables
   * know — such text is a profile note, never chart input. */
  function resolveTypedPlace(text) {
    var p = resolveByName(text);
    if (p) return { name: p.name, lat: p.lat, lon: p.lon, tz: p.tz, preset: true };
    if (gazetteer) {
      var want = normalizePlaceName(text);
      if (want) {
        for (var i = 0; i < gazetteer.keys.length; i++) {
          if (gazetteer.keys[i] === want) return gazetteerRow(i);
        }
      }
    }
    return null;
  }

  /* Load gazetteer.js once, on demand (a birthplace field gaining
   * focus), and resolve true when the table is registered. Pages
   * work without it — presets still resolve — it only widens the
   * table. In Node (tests) it resolves false. */
  var gazetteerPromise = null;
  function ensureGazetteer() {
    if (gazetteer) return Promise.resolve(true);
    if (typeof document === "undefined" || !document.createElement) {
      return Promise.resolve(false);
    }
    if (!gazetteerPromise) {
      gazetteerPromise = new Promise(function (resolve) {
        var s = document.createElement("script");
        s.src = "gazetteer.js?v=202701020307";
        s.async = true;
        s.onload = function () { resolve(!!gazetteer); };
        s.onerror = function () { gazetteerPromise = null; resolve(false); };
        (document.head || document.documentElement).appendChild(s);
      });
    }
    return gazetteerPromise;
  }

  return { CITIES: CITIES, CUSTOM_INDEX: CUSTOM_INDEX,
    tzOffsetMs: tzOffsetMs, localToUtc: localToUtc,
    resolvePlace: resolvePlace, indexOfName: indexOfName,
    resolveByName: resolveByName, normalizePlaceName: normalizePlaceName,
    registerGazetteer: registerGazetteer, gazetteerCount: gazetteerCount,
    searchPlaces: searchPlaces, resolveTypedPlace: resolveTypedPlace,
    ensureGazetteer: ensureGazetteer };
});
