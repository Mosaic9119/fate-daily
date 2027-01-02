"use strict";
/* streak.test.js — the member streak (Mosaic catch, Jan 1, 2027:
 * a signed-out guest walkthrough showed "Day 5 streak" — the old
 * counter was one device-wide localStorage total, shown to everyone
 * and earned by no member). The streak now belongs to the signed-in
 * member alone: keyed by handle, counted on America/Chicago days.
 * Pure helpers by require; the app.js wiring by source assertions.
 * Run: node streak.test.js */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const K = require("./streak.js");

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass++; console.log("  ✓ " + name); }
  else { fail++; console.log("  ✗ " + name); }
}

console.log("streak — Chicago day boundary");
check("05:30 UTC Jan 1 = 23:30 CST Dec 31 in Chicago",
  K.dayKey(new Date("2027-01-01T05:30:00Z")) === "2026-12-31");
check("06:30 UTC Jan 1 = 00:30 CST Jan 1 in Chicago",
  K.dayKey(new Date("2027-01-01T06:30:00Z")) === "2027-1-1");
check("04:30 UTC Jul 1 = 23:30 CDT Jun 30 in Chicago",
  K.dayKey(new Date("2027-07-01T04:30:00Z")) === "2027-6-30");
check("05:30 UTC Jul 1 = 00:30 CDT Jul 1 in Chicago",
  K.dayKey(new Date("2027-07-01T05:30:00Z")) === "2027-7-1");

console.log("streak — previous day (pure calendar arithmetic)");
check("Jan 1 -> Dec 31 of the year before", K.previousDayKey("2027-1-1") === "2026-12-31");
check("Mar 1 -> Feb 28 in a common year", K.previousDayKey("2027-3-1") === "2027-2-28");
check("Mar 1 -> Feb 29 in a leap year", K.previousDayKey("2028-3-1") === "2028-2-29");
check("spring-forward day Mar 14 -> Mar 13", K.previousDayKey("2027-3-14") === "2027-3-13");
check("day after spring forward Mar 15 -> Mar 14", K.previousDayKey("2027-3-15") === "2027-3-14");
check("fall-back day Nov 7 -> Nov 6", K.previousDayKey("2027-11-7") === "2027-11-6");

console.log("streak — whose key");
check("no handle -> no key (a guest has no streak)", K.keyFor(null) === null && K.keyFor("") === null && K.keyFor("  ") === null);
check("a handle keys under the member prefix", K.keyFor("Otzar") === "fateDailyStreak:Otzar");
check("two members never share a key", K.keyFor("Otzar") !== K.keyFor("computer_tester"));
check("a member key is never the old device-wide key", K.keyFor("Otzar") !== K.LEGACY_KEY);

console.log("streak — counting");
const T = "2027-1-1", Y = K.previousDayKey(T);
check("a member's first recorded day is 1", K.advance(null, T, Y).count === 1);
check("same day again does not double-count",
  K.advance({ last: T, count: 3 }, T, Y).count === 3);
check("yesterday -> +1", K.advance({ last: Y, count: 3 }, T, Y).count === 4);
check("a gap resets to 1", K.advance({ last: "2026-12-25", count: 9 }, T, Y).count === 1);
check("a corrupt count cannot inflate", K.advance({ last: Y, count: "x" }, T, Y).count === 2);
check("a stored 0 clamps to 1", K.advance({ last: T, count: 0 }, T, Y).count === 1);

console.log("streak — one device, two members, no inheritance");
const store = {};
function memberVisit(handle, todayKey) {
  const key = K.keyFor(handle);
  assert.ok(key, "member key exists");
  const data = store[key] ? JSON.parse(store[key]) : null;
  const next = K.advance(data, todayKey, K.previousDayKey(todayKey));
  store[key] = JSON.stringify(next);
  return next.count;
}
check("member A builds 1, 2 over two days",
  memberVisit("alice", "2027-1-1") === 1 && memberVisit("alice", "2027-1-2") === 2);
check("member B on the same device starts at 1, not A's 2",
  memberVisit("bob", "2027-1-2") === 1);
check("labels read honestly",
  K.labelFor(1) === "Day 1 — streak started" && K.labelFor(5) === "Day 5 streak");

console.log("streak — page wiring");
const app = fs.readFileSync(path.join(__dirname, "app.js"), "utf8");
const idx = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
check("index.html loads streak.js before app.js",
  idx.indexOf("streak.js") > -1 && idx.indexOf("streak.js") < idx.indexOf("app.js"));
check("app.js gates the streak on the signed-in session", app.indexOf("FateSession.onReady") > -1);
check("app.js reads the member-keyed record", app.indexOf("FateStreak.keyFor") > -1);
check("app.js removes the legacy device-wide key", app.indexOf('removeItem("fateDailyStreak")') > -1);
check("app.js never reads the legacy key",
  !/getItem\("fateDailyStreak"\)/.test(app) && !/getItem\('fateDailyStreak'\)/.test(app));

console.log("\nstreak: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
