/* Fate Daily — the member streak.
 *
 * What the streak is: the number of consecutive America/Chicago
 * calendar days on which the SIGNED-IN member has opened the app,
 * recorded on this device under a key that belongs to that member
 * alone (fateDailyStreak:<handle>). It is shown only to that member
 * and only ever counts that member's own recorded days. A guest has
 * no streak: nothing is read, written or shown while signed out.
 *
 * What it replaced (Jan 1, 2027 — Mosaic spotted "Day 5 streak" on
 * his own phone during a signed-out guest walkthrough): the original
 * counter ran for every visitor under ONE device-wide key,
 * "fateDailyStreak", counting mere home-page loads since before
 * accounts existed. Its arithmetic was honest for a device — five
 * straight days of opening the site really did read "Day 5" — but it
 * was nobody's streak: it showed to guests, and a brand-new member
 * signing in on a shared device would have inherited whatever total
 * the device had piled up. The legacy key is never read here and
 * app.js removes it on sight: a device total cannot be attributed
 * to a person, so it is never carried into a member's streak.
 *
 * Day boundary: America/Chicago, the app's editorial day (the daily
 * card and the 6 AM CST sky are Chicago days) — not the device's
 * local timezone. The previous-day key is pure calendar arithmetic
 * on the Chicago date, so a 23- or 25-hour DST day cannot skew it.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(root);
  else root.FateStreak = factory(root);
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";

  var TIME_ZONE = "America/Chicago";
  var LEGACY_KEY = "fateDailyStreak";
  var KEY_PREFIX = "fateDailyStreak:";

  /* The calendar date (in the given IANA zone) that contains the
   * instant, as {y, m, d}. Falls back to the device's local date if
   * Intl cannot answer — never throws. */
  function datePartsInZone(instant, timeZone) {
    try {
      var parts = new Intl.DateTimeFormat("en-US", {
        timeZone: timeZone, year: "numeric", month: "numeric", day: "numeric"
      }).formatToParts(instant);
      var y = 0, m = 0, d = 0;
      for (var i = 0; i < parts.length; i++) {
        if (parts[i].type === "year") y = Number(parts[i].value);
        else if (parts[i].type === "month") m = Number(parts[i].value);
        else if (parts[i].type === "day") d = Number(parts[i].value);
      }
      if (y && m && d) return { y: y, m: m, d: d };
    } catch (e) { /* fall through to the local date */ }
    return { y: instant.getFullYear(), m: instant.getMonth() + 1, d: instant.getDate() };
  }

  /* "Y-M-D" — the same unpadded shape the original counter stored. */
  function keyOf(parts) { return parts.y + "-" + parts.m + "-" + parts.d; }

  function dayKey(instant, timeZone) {
    return keyOf(datePartsInZone(instant, timeZone || TIME_ZONE));
  }

  /* The calendar day before a "Y-M-D" key, by pure calendar
   * arithmetic (anchored at UTC noon) — DST-proof by construction. */
  function previousDayKey(key) {
    var p = String(key).split("-");
    var t = Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2]), 12) - 86400000;
    var d = new Date(t);
    return d.getUTCFullYear() + "-" + (d.getUTCMonth() + 1) + "-" + d.getUTCDate();
  }

  /* The storage key for one member, or null when there is no member
   * handle — a guest's null key is what keeps the streak off the
   * page and out of storage for signed-out visitors. */
  function keyFor(handle) {
    var h = String(handle == null ? "" : handle).trim();
    return h ? KEY_PREFIX + h : null;
  }

  /* The record after a visit on todayKey, given the stored record
   * and yesterday's key. The original counter's rules, unchanged:
   * same day → unchanged; yesterday → +1; anything else → 1. */
  function advance(data, todayKey, yKey) {
    if (data && data.last === todayKey) {
      return { last: todayKey, count: Math.max(1, Number(data.count) || 1) };
    }
    var count = data && data.last === yKey ? (Number(data.count) || 1) + 1 : 1;
    return { last: todayKey, count: count };
  }

  function labelFor(count) {
    return count > 1 ? "Day " + count + " streak" : "Day 1 — streak started";
  }

  var api = {
    TIME_ZONE: TIME_ZONE, LEGACY_KEY: LEGACY_KEY, KEY_PREFIX: KEY_PREFIX,
    datePartsInZone: datePartsInZone, dayKey: dayKey,
    previousDayKey: previousDayKey, keyFor: keyFor,
    advance: advance, labelFor: labelFor
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.FateStreak = api;
  return api;
});
