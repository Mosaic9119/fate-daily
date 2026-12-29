/* Synastry + day-by-day verification. Run: node synastry.test.js */
"use strict";
const A = require("./astro.js");
const S = require("./synastry.js");
let failures = 0;
function ok(label, cond, extra) {
  if (!cond) failures++;
  console.log((cond ? "PASS" : "FAIL") + " " + label + (extra ? ": " + extra : ""));
}

// Midpoint wraps the short arc.
ok("midpoint 350/10 = 0", Math.abs(((S.midpoint(350, 10) + 540) % 360) - 180) < 1e-9, S.midpoint(350, 10));
ok("midpoint 0/90 = 45", S.midpoint(0, 90) === 45);
ok("midpoint identical", S.midpoint(123, 123) === 123);

// Aspect strength signs.
ok("Venus trine Moon positive", S.aspectStrength({ a: "Venus", b: "Moon", aspect: "Trine", orb: 0 }) > 0);
ok("Mars square Saturn negative", S.aspectStrength({ a: "Mars", b: "Saturn", aspect: "Square", orb: 0 }) < 0);
ok("Venus conj Jupiter > Mars conj Saturn",
  S.aspectStrength({ a: "Venus", b: "Jupiter", aspect: "Conjunction", orb: 0 }) >
  S.aspectStrength({ a: "Mars", b: "Saturn", aspect: "Conjunction", orb: 0 }));
ok("exact beats wide orb",
  Math.abs(S.aspectStrength({ a: "Sun", b: "Moon", aspect: "Trine", orb: 0 })) >
  Math.abs(S.aspectStrength({ a: "Sun", b: "Moon", aspect: "Trine", orb: 5 })));

// Identical charts: every planet conjuncts itself -> many aspects, high harmony.
const chartA = A.natalChart(new Date(Date.UTC(1991, 11, 2, 18)), 46.8772, -96.7898, true);
const same = S.synastry(chartA, chartA, "You", "Them");
const selfConj = same.aspects.filter((x) => x.a === x.b && x.aspect === "Conjunction");
ok("identical charts: 11 self-conjunctions (9 planets + ASC + MC)", selfConj.length === 11, selfConj.length);
ok("identical charts harmony high", same.scores.harmony >= 70, same.scores.harmony);
ok("composite of identical = natal", same.composite.every((c, i) =>
  A.separation(c.lon, chartA.planets[i].lon) < 1e-9));

// Two different people: bounded scores, sorted aspects, composite signs valid.
const chartB = A.natalChart(new Date(Date.UTC(1994, 4, 17, 9, 30)), 29.4241, -98.4936, true);
const syn = S.synastry(chartA, chartB, "You", "Them");
console.log("Sample synastry scores", JSON.stringify(syn.scores), "| aspects", syn.aspects.length);
console.log("Top aspects:", syn.aspects.slice(0, 4).map((x) =>
  x.a + " " + x.aspect + " " + x.b + " orb " + x.orb).join("; "));
Object.entries(syn.scores).forEach(([k, v]) =>
  ok("score bounded " + k, v >= 5 && v <= 98, v));
ok("aspects sorted by |strength|", syn.aspects.every((x, i) =>
  i === 0 || Math.abs(syn.aspects[i - 1].strength) >= Math.abs(x.strength)));
ok("readings name both people", syn.aspects.every((x) =>
  x.reading.includes("You") && x.reading.includes("Them")));

// Unknown birth time still works (no angles).
const chartNoTime = A.natalChart(new Date(Date.UTC(1990, 0, 15, 12)), 41.8781, -87.6298, false);
const syn2 = S.synastry(chartA, chartNoTime, "You", "Them");
ok("unknown-time synastry runs", syn2.aspects.length > 0 && syn2.scores.overall >= 5);

// Day-by-day: 30 consecutive days, deterministic, scores actually vary.
const range = S.dailyRange(chartA, chartB, syn, "2026-12-21", 30);
ok("30 days returned", range.days.length === 30);
ok("dates consecutive", range.days[0].date === "2026-12-21" && range.days[29].date === "2027-01-19",
  range.days[29].date);
ok("2026-12-21 is Monday", range.days[0].weekday === "Monday", range.days[0].weekday);
const overalls = range.days.map((d) => d.scores.overall);
const distinct = new Set(overalls).size;
ok("daily scores vary", distinct >= 8, distinct + " distinct of 30, range " +
  Math.min(...overalls) + "-" + Math.max(...overalls));
ok("daily scores bounded", overalls.every((v) => v >= 3 && v <= 99));
ok("best >= hardest", range.best.scores.overall >= range.hardest.scores.overall);
const again = S.dayAlignment(chartA, chartB, syn, "2026-12-25");
const first = range.days.find((d) => d.date === "2026-12-25");
ok("deterministic same day", again.scores.overall === first.scores.overall &&
  again.reading === first.reading);
ok("every day has reading + verdict", range.days.every((d) => d.reading.length > 20 && d.verdict.length > 5));
ok("hits reference a person", range.days.every((d) =>
  d.hits.every((h) => h.person === "You" || h.person === "Them")));
console.log("Week sample:", range.days.slice(0, 7).map((d) =>
  d.weekday.slice(0, 3) + " " + d.scores.overall).join(" | "));
console.log("Best:", range.best.date, range.best.scores.overall,
  "| Hardest:", range.hardest.date, range.hardest.scores.overall);
console.log("Sample day reading:", range.days[0].reading);

// Range clamp.
ok("range clamps to 30", S.dailyRange(chartA, chartB, syn, "2026-12-21", 90).days.length === 30);
ok("range min 1", S.dailyRange(chartA, chartB, syn, "2026-12-21", 0).days.length === 1);

console.log(failures ? failures + " FAILURES" : "ALL CHECKS PASSED");
process.exit(failures ? 1 : 0);
