/* forecast.test.js — the 2027 year-ahead forecast is genuinely computed. */
"use strict";
const assert = require("assert");
const Astro = require("./astro.js");
const F = require("./forecast.js");
const Paid = require("./paid.js");
const Greats = require("./greats.js");
const Tarot = require("./tarot-greats.js");
const Deck = require("./deck.js");

/* Scorpio-rising case (1985-01-01 03:30 Fargo local = 09:30 UTC). */
const natal = Astro.natalChart(new Date(Date.UTC(1985, 0, 1, 9, 30)), 46.8772, -96.7898, true);
assert.strictEqual(natal.ascendant.sign, "Scorpio");
const fc = F.computeForecast(natal, 2027, "money");
assert.strictEqual(fc.months.length, 12);
assert.ok(fc.houseBasis.includes("Scorpio"));
for (const m of fc.months) {
  assert.ok(m.newMoon && m.newMoon.house >= 1 && m.newMoon.house <= 12, m.label + " new moon house");
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(m.newMoon.dateISO), m.label + " new moon date");
  assert.strictEqual(m.backdrop.length, 2, "Jupiter + Saturn backdrop");
  assert.ok(m.theme.includes(m.newMoon.sign), m.label + " theme cites its computed New Moon");
  assert.ok(m.theme.length > 150, m.label + " theme is substantive, not filler");
}
/* Months genuinely differ from each other. */
assert.notStrictEqual(fc.months[0].theme, fc.months[6].theme);
/* Focus changes the reading. */
const fcCareer = F.computeForecast(natal, 2027, "career");
assert.notStrictEqual(fc.months[0].theme, fcCareer.months[0].theme);
assert.strictEqual(fc.months[0].focusHouse, 2);
assert.strictEqual(fcCareer.months[0].focusHouse, 10);
/* A different chart gives a different year. */
const natal2 = Astro.natalChart(new Date(Date.UTC(1990, 5, 15, 14, 0)), 40.7128, -74.006, true);
assert.notStrictEqual(F.computeForecast(natal2, 2027, "money").months[2].theme, fc.months[2].theme);
/* No birth time: solar houses, honestly labeled. */
const noTime = Astro.natalChart(new Date(Date.UTC(1985, 0, 1, 12, 0)), 0, 0, false);
const fcSolar = F.computeForecast(noTime, 2027, "self");
assert.ok(fcSolar.houseBasis.includes("Solar houses"), fcSolar.houseBasis);

/* Paid integration: a year-ahead record gets all twelve months; a
 * plain record does not; a year-ahead record with no birth date gets
 * the honest chart-needed note path (forecast null, never faked). */
const deps = { Astro, Greats, Tarot, deck: Deck };
const yearRec = Paid.buildReading({
  sign: "scorpio", focus: "money", birthDate: "1985-01-01", birthTime: "03:30",
  timeKnown: true, placeName: "Fargo, ND", tz: "America/Chicago", lat: 46.8772, lon: -96.7898,
  cardName: "The Fool", yearAhead: true, year: 2027, date: "2026-12-28"
}, deps);
assert.ok(yearRec.forecast && yearRec.forecast.months.length === 12, "year-ahead reading carries 12 computed months");
assert.ok(yearRec.forecast.months.every((m) => m.theme.includes("house")), "every month is house-computed");
const plainRec = Paid.buildReading({
  sign: "scorpio", focus: "money", birthDate: "1985-01-01", birthTime: "03:30",
  timeKnown: true, placeName: "Fargo, ND", tz: "America/Chicago", lat: 46.8772, lon: -96.7898,
  cardName: "The Fool", date: "2026-12-28"
}, deps);
assert.strictEqual(plainRec.forecast, null, "no forecast unless the year-ahead product was bought");
const noChart = Paid.buildReading({ sign: "leo", focus: "money", yearAhead: true, year: 2027, date: "2026-12-28" }, deps);
assert.strictEqual(noChart.forecast, null, "no birth date -> no fabricated forecast");

/* Copy consistency: the quiz promises month-by-month AND the engine
 * delivers it (the promise was false before forecast.js existed). */
const fs = require("fs");
const appSrc = fs.readFileSync(__dirname + "/app.js", "utf8");
assert.ok(appSrc.includes("month by month"), "quiz copy promises the monthly breakdown");
assert.ok(appSrc.includes("Sample month"), "a real labeled sample month is shown");
console.log("forecast.test.js OK");
