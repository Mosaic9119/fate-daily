/* Verification against known astronomical events. Run: node astro.test.js */
"use strict";
const A = require("./astro.js");
let failures = 0;
function check(label, actual, expected, tol) {
  const diff = Math.abs(((actual - expected + 540) % 360) - 180);
  const ok = diff <= tol;
  if (!ok) failures++;
  console.log((ok ? "PASS" : "FAIL") + " " + label + ": " + actual.toFixed(3) +
    " expected ~" + expected + " (diff " + diff.toFixed(3) + "°, tol " + tol + "°)");
}
const L = (d) => A.longitudes(d);

// J2000 epoch: Sun ~10°22′ Capricorn (280.37°)
check("Sun J2000", L(new Date(Date.UTC(2000, 0, 1, 12))).Sun, 280.37, 0.1);
// New Moon 2000-01-06 18:14 UTC: Moon conjunct Sun at ~15°44′ Capricorn
let l = L(new Date(Date.UTC(2000, 0, 6, 18, 14)));
check("New Moon elongation", A.separation(l.Moon, l.Sun), 0, 0.2);
check("New Moon longitude", l.Moon, 285.74, 0.3);
// Full Moon 2024-04-23 23:49 UTC: Moon opposite Sun, ~4° Scorpio
l = L(new Date(Date.UTC(2024, 3, 23, 23, 49)));
check("Full Moon elongation", A.separation(l.Moon, l.Sun), 180, 0.3);
check("Full Moon longitude", l.Moon, 214.3, 0.5);
// March equinox 2026-03-20 14:46 UTC: Sun at 0° Aries
check("Equinox Sun", L(new Date(Date.UTC(2026, 2, 20, 14, 46))).Sun, 0, 0.1);
// December solstice 2026-12-21 ~20:50 UTC: Sun at 0° Capricorn (270°)
check("Solstice Sun", L(new Date(Date.UTC(2026, 11, 21, 20, 50))).Sun, 270, 0.15);
// Known sign placements: Jupiter in Gemini mid-2024, Saturn in Pisces 2024,
// Neptune in Pisces until 2025/26, Uranus in Taurus 2024.
l = L(new Date(Date.UTC(2024, 6, 1, 12)));
console.log("2024-07-01 Jupiter", A.formatLon(l.Jupiter), "| Saturn", A.formatLon(l.Saturn),
  "| Uranus", A.formatLon(l.Uranus), "| Neptune", A.formatLon(l.Neptune));
if (A.signOf(l.Jupiter) !== "Gemini") { failures++; console.log("FAIL Jupiter sign"); }
if (A.signOf(l.Saturn) !== "Pisces") { failures++; console.log("FAIL Saturn sign"); }
if (A.signOf(l.Uranus) !== "Taurus") { failures++; console.log("FAIL Uranus sign"); }
// Mercury retrograde April 2024 (Apr 1–25): flag must be true on Apr 10.
if (!L(new Date(Date.UTC(2024, 3, 10, 12)))._retro.Mercury) {
  failures++; console.log("FAIL Mercury retrograde Apr 2024");
} else console.log("PASS Mercury retrograde Apr 2024");
// Ascendant sanity: at equator, LST 0h -> Ascendant Cancer (90°), MC Aries (0°).
// Find via angles(): lon chosen so LST=0 at a fixed instant.
const t = new Date(Date.UTC(2000, 0, 1, 12));
const lonForLst0 = -A.gmstDeg(t);
const ang = A.angles(t, 0, lonForLst0);
check("Ascendant at LST 0, equator", ang.ascendant, 90, 0.01);
check("MC at LST 0", ang.midheaven, 0, 0.01);
// Whole-sign houses + aspects run end to end.
const chart = A.natalChart(new Date(Date.UTC(1991, 11, 2, 18)), 46.8772, -96.7898, true);
console.log("Sample chart ASC", chart.ascendant.formatted, "MC", chart.midheaven.formatted);
chart.planets.forEach((p) => console.log(" ", p.name, p.formatted, "house", p.house, p.retrograde ? "R" : ""));
if (chart.planets.some((p) => p.house < 1 || p.house > 12)) { failures++; console.log("FAIL houses"); }
const tr = A.transits(chart, new Date(Date.UTC(2026, 11, 21, 12)));
console.log("Transits 2026-12-21 aspects:", tr.aspects.length,
  tr.aspects.slice(0, 3).map((a) => a.a + " " + a.aspect + " natal " + a.b + " orb " + a.orb).join("; "));
console.log(failures ? failures + " FAILURES" : "ALL CHECKS PASSED");
process.exit(failures ? 1 : 0);
