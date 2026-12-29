/* Fate Daily — shared birthplace table + timezone conversion.
 * Single source of truth for the preset cities and the DST-correct
 * local-time -> UTC conversion, consumed by chart.js, greats-ui.js,
 * compare.js and paid.js. Previously each file carried its own copy of
 * the table (and paid.js never read the city selects at all, which lost
 * the visitor's birthplace between the free chart and checkout).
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

  /* Index of a saved placeName in CITIES (for re-selecting it in a form),
   * or -1 when it is not a preset. */
  function indexOfName(name) {
    for (var i = 0; i < CITIES.length; i++) if (CITIES[i][0] === name) return i;
    return -1;
  }
  var CUSTOM_INDEX = CITIES.length - 1;

  return { CITIES: CITIES, CUSTOM_INDEX: CUSTOM_INDEX,
    tzOffsetMs: tzOffsetMs, localToUtc: localToUtc,
    resolvePlace: resolvePlace, indexOfName: indexOfName };
});
