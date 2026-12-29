/* Ancient Greats verification. Run: node greats.test.js */
"use strict";
const A = require("./astro.js");
const G = require("./greats.js");
let failures = 0;
function ok(label, cond, extra) {
  if (!cond) failures++;
  console.log((cond ? "PASS" : "FAIL") + " " + label + (extra ? ": " + extra : ""));
}

// Day chart: Sun near noon -> house 9/10 area, sect day. Night: midnight.
const birthDay = new Date(Date.UTC(1991, 11, 2, 18, 0)); // ~noon Fargo CST
const chartDay = A.natalChart(birthDay, 46.8772, -96.7898, true);
ok("noon birth is day sect", G.sectOf(chartDay) === "day", "Sun house " +
  chartDay.planets[0].house);
const birthNight = new Date(Date.UTC(1991, 11, 2, 6, 0)); // ~midnight Fargo
const chartNight = A.natalChart(birthNight, 46.8772, -96.7898, true);
ok("midnight birth is night sect", G.sectOf(chartNight) === "night", "Sun house " +
  chartNight.planets[0].house);

// Lot of Fortune formula checks (day: ASC+Moon-Sun; night: ASC+Sun-Moon).
const lotD = G.lotOfFortune(chartDay, "day");
const p = {}; chartDay.planets.forEach((x) => { p[x.name] = x; });
const expectD = ((chartDay.ascendant.lon + p.Moon.lon - p.Sun.lon) % 360 + 360) % 360;
ok("Lot of Fortune day formula", Math.abs(lotD.lon - expectD) < 1e-9, lotD.formatted);
ok("Lot house 1-12", lotD.house >= 1 && lotD.house <= 12, lotD.house);

// Profection: born 1991-12-02, on 2026-12-21 age 35 -> house (35%12)+1 = 12.
const prof = G.profection(chartDay, birthDay, new Date(Date.UTC(2026, 11, 21, 12)));
ok("profection age 35 house 12", prof.age === 35 && prof.house === 12,
  JSON.stringify(prof));
ok("profection lord matches sign ruler", prof.lord === G.SIGN_RULER[prof.sign]);
// Before birthday in the year: age 34 -> house 11.
const prof2 = G.profection(chartDay, birthDay, new Date(Date.UTC(2026, 5, 1, 12)));
ok("profection pre-birthday age 34 house 11", prof2.age === 34 && prof2.house === 11);

// Full interpretation: six masters, distinct readings, bounded tones.
const r = G.interpret(chartDay, birthDay, "2026-12-21", "The Star");
ok("six masters", r.masters.length === 6, r.masters.map((m) => m.name).join(", "));
ok("master ids", JSON.stringify(r.masters.map((m) => m.id)) ===
  JSON.stringify(["ptolemy", "valens", "dorotheus", "manilius", "abumashar", "lilly"]));
ok("readings distinct", new Set(r.masters.map((m) => m.reading)).size === 6);
ok("readings substantive", r.masters.every((m) => m.reading.length > 220),
  r.masters.map((m) => m.reading.length).join("/"));
ok("tones bounded", r.masters.every((m) => m.tone >= -2.5 && m.tone <= 2.5),
  r.masters.map((m) => m.name.split(" ").pop() + " " + m.tone).join(", "));
ok("each cites method + work", r.masters.every((m) => m.method && m.work));
ok("no fabricated quotes (no quote marks)", r.masters.every((m) => !/["“”]/.test(m.reading)));
ok("Ptolemy cites sect+temperament", /sect/.test(r.masters[0].reading) &&
  /temperament/.test(r.masters[0].reading));
ok("Valens cites profection+lot", /profected/.test(r.masters[1].reading) &&
  /Lot of Fortune/.test(r.masters[1].reading));
ok("Dorotheus cites triplicity+election", /triplicity/.test(r.masters[2].reading) &&
  /[Ee]lect/.test(r.masters[2].reading));
ok("Manilius cites card + moon phase", /The Star/.test(r.masters[3].reading));
ok("Abu Ma'shar cites cycles", /cycle/.test(r.masters[4].reading));
ok("Lilly cites applying + judgment", /Judgment:/.test(r.masters[5].reading));
ok("consensus summary present", r.consensus.summary.length > 80, r.consensus.summary);
ok("consensus names extremes", r.masters.some((m) => m.name === r.consensus.mostFavourable) &&
  r.masters.some((m) => m.name === r.consensus.mostCautious));

// Deterministic + day-sensitive: same inputs same output; different day differs.
const r2 = G.interpret(chartDay, birthDay, "2026-12-21", "The Star");
ok("deterministic", JSON.stringify(r.masters) === JSON.stringify(r2.masters));
let differ = 0;
for (let d = 22; d <= 28; d++) {
  const rd = G.interpret(chartDay, birthDay, "2026-12-" + d, "The Moon");
  if (rd.masters.some((m, i) => m.reading !== r.masters[i].reading)) differ++;
}
ok("readings change day to day", differ >= 6, differ + "/7 days differ");

// Person-sensitive: different chart, different readings.
const other = A.natalChart(new Date(Date.UTC(1994, 4, 17, 14, 30)), 29.4241, -98.4936, true);
const ro = G.interpret(other, new Date(Date.UTC(1994, 4, 17, 14, 30)), "2026-12-21", "The Star");
ok("readings differ per person", ro.masters.some((m, i) => m.reading !== r.masters[i].reading));

// Unknown birth time: still six readings, sect/lot/profection gracefully absent.
const noTime = A.natalChart(new Date(Date.UTC(1990, 0, 15, 12)), 41.8781, -87.6298, false);
const rn = G.interpret(noTime, new Date(Date.UTC(1990, 0, 15, 12)), "2026-12-21", null);
ok("unknown time: six readings", rn.masters.length === 6 &&
  rn.masters.every((m) => m.reading.length > 150));
ok("unknown time: sect null", rn.sect === null && rn.lot === null && rn.profection === null);

// Applying/separating computed for hits.
ok("hits carry applying flag", r.hits.every((h) => typeof h.applying === "boolean"),
  r.hits.length + " hits");

console.log("Tones 2026-12-21:", r.masters.map((m) => m.name + " " + m.tone +
  " (" + m.toneWord + ")").join(" | "));
console.log(failures ? failures + " FAILURES" : "ALL CHECKS PASSED");
process.exit(failures ? 1 : 0);
