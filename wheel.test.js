/* FateWheel (wheel.js) — geometry, honesty and animation-wiring
 * checks against the frozen ask-rebuild chart (2027-01-01 04:39 UTC,
 * Fargo, ND — ask-rebuild/facts.json) and Astra's orientation
 * fixture (2027-01-02 06:00 CST, Fargo). Run: node wheel.test.js */
"use strict";
const fs = require("node:fs");
const assert = require("node:assert/strict");
const A = require("./astro.js");
const W = require("./wheel.js");
const facts = JSON.parse(fs.readFileSync("./ask-rebuild/facts.json", "utf8"));

let failures = 0;
function check(label, ok, detail) {
  if (!ok) failures++;
  console.log((ok ? "PASS" : "FAIL") + " " + label + (detail ? " — " + detail : ""));
}
/* The wheel's projection, stated from the CHART's meaning — not
 * restated from wheel.js: the Ascendant stands at the left (9
 * o'clock); a longitude 90° ahead of the Ascendant stands at the
 * BOTTOM (the IC direction), 180° ahead at the right (the
 * Descendant), 270° ahead at the TOP (the Midheaven direction);
 * longitudes advance counter-clockwise. In screen coordinates
 * (y down) that is x = C − r·cos θ, y = C + r·sin θ with
 * θ = lon − ascLon. (The first cut of this suite copied the
 * module's own formula into expectPoint and so passed a vertically
 * flipped wheel — Astra's catch, Jan 1 2027. These expectations
 * are derived from the chart, and the cardinal/fixture checks
 * below assert the meaning directly.) */
function expectPoint(lon, r, ascLon) {
  const th = (lon - ascLon) * Math.PI / 180;
  return {
    x: Math.round((200 - r * Math.cos(th)) * 10) / 10,
    y: Math.round((200 + r * Math.sin(th)) * 10) / 10
  };
}
/* Read a plotted position back as a wheel offset from the
 * Ascendant: 0° at the ASC (left), increasing counter-clockwise —
 * 90° at the bottom, 180° at the right, 270° at the top. Recovered
 * from the coordinates alone, so the check speaks about where the
 * ink actually landed, not about the inputs. */
function wheelOffsetOf(x, y) {
  const t = Math.atan2(y - 200, -(x - 200)) * 180 / Math.PI;
  return ((t % 360) + 360) % 360;
}

/* --- The frozen chart, from the site's own engine --- */
const when = new Date(facts.instantUTC);
const chart = A.natalChart(when, facts.place.lat, facts.place.lon, true);
check("frozen Ascendant matches facts.json",
  Math.abs(chart.ascendant.lon - facts.ascendant.lon) < 0.01,
  chart.ascendant.formatted + " vs " + facts.ascendant.formatted);
const merc = chart.planets.find((p) => p.name === "Mercury");
const mercFact = facts.planets.find((p) => p.name === "Mercury");
check("frozen Mercury matches facts.json",
  Math.abs(merc.lon - mercFact.lon) < 0.01, merc.formatted);

const G = W.geometry(chart, A.SIGN_GLYPHS, { seed: 42 });

/* --- Geometry: known longitudes land at known positions --- */
check("geometry carries the Ascendant", G.hasAngles && Math.abs(G.ascLon - facts.ascendant.lon) < 0.01);
const ascOuter = { x: G.angles.asc.x2, y: G.angles.asc.y2 };
check("ASC line ends at the left rim (9 o'clock)",
  ascOuter.x === 200 - W.RADII.out && ascOuter.y === 200,
  "(" + ascOuter.x + "," + ascOuter.y + ")");

/* --- The cardinal points, in the chart's own terms (Astra) --- */
const RC = W.RADII.planet, ASC0 = facts.ascendant.lon;
const cardAt = (off) => W.point(ASC0 + off, RC, ASC0);
check("ASC plots at the left", (() => { const p = cardAt(0); return p.x === 200 - RC && p.y === 200; })(),
  JSON.stringify(cardAt(0)));
check("ASC+90° plots at the BOTTOM (IC direction)", (() => { const p = cardAt(90); return p.x === 200 && p.y === 200 + RC; })(),
  JSON.stringify(cardAt(90)));
check("ASC+180° plots at the right (Descendant)", (() => { const p = cardAt(180); return p.x === 200 + RC && p.y === 200; })(),
  JSON.stringify(cardAt(180)));
check("ASC+270° plots at the TOP (Midheaven direction)", (() => { const p = cardAt(270); return p.x === 200 && p.y === 200 - RC; })(),
  JSON.stringify(cardAt(270)));
const gMerc = G.planets.find((p) => p.name === "Mercury");
const wantMerc = expectPoint(mercFact.lon, W.RADII.planet, facts.ascendant.lon);
check("Mercury glyph sits at its computed longitude",
  gMerc.x === wantMerc.x && gMerc.y === wantMerc.y,
  "(" + gMerc.x + "," + gMerc.y + ") vs (" + wantMerc.x + "," + wantMerc.y + ")");
check("Mercury degree label is its true degree", gMerc.degLabel === "10°13′", gMerc.degLabel);
check("degreeLabel formats the Ascendant degree", W.degreeLabel(facts.ascendant.lon) === "17°46′");

/* --- The Sun/Mercury conjunction: glyph displaced, truth kept --- */
const gSun = G.planets.find((p) => p.name === "Sun");
const sunFact = facts.planets.find((p) => p.name === "Sun");
check("Sun glyph displaced along the arc (0.3° conjunction cannot share a point)",
  Math.abs(gSun.displayLon - sunFact.lon) > 9, "displayed at " + gSun.displayLon.toFixed(2) + "°");
const wantTick = expectPoint(sunFact.lon, W.RADII.signIn - 4, facts.ascendant.lon);
check("Sun tick stays at the TRUE longitude",
  gSun.tick.x1 === wantTick.x && gSun.tick.y1 === wantTick.y);
const disp = W.displayLongitudes(chart.planets);
function dispSep(a, b) {
  let d = Math.abs(disp[a] - disp[b]) % 360;
  return d > 180 ? 360 - d : d;
}
check("Saturn/Neptune glyphs (6.7° apart) end at least 11° apart on the wheel",
  dispSep("Saturn", "Neptune") >= 10.99, dispSep("Saturn", "Neptune").toFixed(2) + "°");
check("no two glyphs closer than the minimum arc",
  chart.planets.every((p) => chart.planets.every((q) =>
    p === q || dispSep(p.name, q.name) >= 10.99)));

/* --- Aspect chords: true longitudes, typed styling --- */
const conj = G.aspects.find((a) => a.type === "Conjunction" &&
  ((a.a === "Sun" && a.b === "Mercury") || (a.a === "Mercury" && a.b === "Sun")));
check("Sun–Mercury conjunction chord drawn", !!conj);
if (conj) {
  const wantA = expectPoint(sunFact.lon, W.RADII.aspect, facts.ascendant.lon);
  const wantB = expectPoint(mercFact.lon, W.RADII.aspect, facts.ascendant.lon);
  const ends = [{ x: conj.x1, y: conj.y1 }, { x: conj.x2, y: conj.y2 }];
  check("conjunction chord endpoints sit at the true longitudes on the aspect disc",
    ends.some((e) => e.x === wantA.x && e.y === wantA.y) &&
    ends.some((e) => e.x === wantB.x && e.y === wantB.y));
  check("conjunction chord carries the conjunction class", conj.cls === "fw-asp-conj");
}
check("aspect chords capped and staggered last",
  G.aspects.length <= 12 && G.aspects.every((a) => a.delay >= 1600));

/* --- Houses: whole-sign numbers ride the Ascendant sign --- */
check("12 cusps and 12 house numbers when the time is known",
  G.cusps.length === 12 && G.houseNumbers.length === 12);
check("house 1 number sits in the Ascendant's sign (Virgo)",
  (() => {
    const h1 = G.houseNumbers[0];
    const want = expectPoint(facts.ascendant.lon - (facts.ascendant.lon % 30) + 15,
      W.RADII.house, facts.ascendant.lon);
    return h1.n === 1 && h1.x === want.x && h1.y === want.y;
  })());

/* --- Houses advance counter-clockwise around the wheel ---
 * Each house number's plotted position, read back as a wheel
 * offset, must stand 30° further round than the one before,
 * starting at the middle of the Ascendant's sign. */
function housesAdvanceCCW(GG, ascLon) {
  const start = ((Math.floor(ascLon / 30) * 30 + 15 - ascLon) % 360 + 360) % 360;
  return GG.houseNumbers.every((h, i) => {
    const want = (start + 30 * i) % 360;
    let d = Math.abs(wheelOffsetOf(h.x, h.y) - want);
    if (d > 180) d = 360 - d;
    return d < 0.6;
  });
}
check("frozen chart: houses advance counter-clockwise, 30° a house",
  housesAdvanceCCW(G, facts.ascendant.lon));

/* --- Astra's fixture: Jan 2 2027, 06:00 CST, Fargo ---
 * The demonstration she ran against the public engine: ASC
 * 251.00089° (left, as intended) but MC 185.56757° plotted BELOW
 * center at (121, 372.8) — wrong for the Midheaven — and house 2
 * in the upper-left. Values pinned from astro.js itself; they
 * match her figures to the digit. */
const fxChart = A.natalChart(new Date("2027-01-02T12:00:00Z"),
  facts.place.lat, facts.place.lon, true); // 06:00 CST
check("fixture Ascendant pinned (Astra's figure)",
  Math.abs(fxChart.ascendant.lon - 251.00089) < 0.01, fxChart.ascendant.formatted);
check("fixture Midheaven pinned (Astra's figure)",
  Math.abs(fxChart.midheaven.lon - 185.56757) < 0.01, fxChart.midheaven.formatted);
const GF = W.geometry(fxChart, A.SIGN_GLYPHS, { seed: 42 });
check("fixture MC plots ABOVE the horizon (both ends of its line)",
  GF.angles.mc.y1 < 200 && GF.angles.mc.y2 < 200,
  "(" + GF.angles.mc.x2 + "," + GF.angles.mc.y2 + ")");
check("fixture MC outer point is (121, 27.2) — the reflection of the flipped (121, 372.8)",
  GF.angles.mc.x2 === 121 && GF.angles.mc.y2 === 27.2,
  "(" + GF.angles.mc.x2 + "," + GF.angles.mc.y2 + ")");
check("fixture house 2 sits lower-left (below the horizon, ahead of the ASC)",
  GF.houseNumbers[1].x < 200 && GF.houseNumbers[1].y > 200,
  "(" + GF.houseNumbers[1].x + "," + GF.houseNumbers[1].y + ")");
check("fixture: houses advance counter-clockwise, 30° a house",
  housesAdvanceCCW(GF, fxChart.ascendant.lon));

/* --- The sky: generated, modest, deterministic --- */
check("star field is modest (50–100 stars)", G.stars.length >= 50 && G.stars.length <= 100,
  G.stars.length + " stars");
check("only a few stars twinkle (<= 7)", G.stars.filter((s) => s.twinkle).length <= 7,
  G.stars.filter((s) => s.twinkle).length + " twinkling");
const svgA = W.render(chart, { signGlyphs: A.SIGN_GLYPHS, seed: 42, uid: "t1" });
const svgB = W.render(chart, { signGlyphs: A.SIGN_GLYPHS, seed: 42, uid: "t1" });
check("render is deterministic for a given seed", svgA === svgB);
check("render carries the sky gradient, halo and star field",
  svgA.includes('id="fwSkyt1"') && svgA.includes('id="fwHalot1"') && svgA.includes('class="fw-stars"'));
check("render stages the animation (rings, spokes, planets, aspects)",
  svgA.includes("fw-draw") && svgA.includes("fw-planet-g") && svgA.includes("fw-asp-conj"));

/* --- No birth time: no cusps, no numbers, no angles, ever --- */
const noonChart = A.natalChart(when, facts.place.lat, facts.place.lon, false);
assert.equal(noonChart.ascendant, null);
const GN = W.geometry(noonChart, A.SIGN_GLYPHS, { seed: 42 });
check("no-time geometry has no cusps, numbers or angles",
  GN.cusps === null && GN.houseNumbers === null && GN.angles === null && !GN.hasAngles);
const svgN = W.render(noonChart, { signGlyphs: A.SIGN_GLYPHS, seed: 42, uid: "t2" });
check("no-time wheel renders no ASC/MC, cusps or house numbers",
  !svgN.includes(">ASC<") && !svgN.includes(">MC<") &&
  !svgN.includes("fw-cusp") && !svgN.includes("fw-house"));
check("no-time wheel still draws signs, planets and aspects",
  svgN.includes("fw-sign") && svgN.includes("fw-planet-g"));

/* --- Reduced motion: instant, complete, still --- */
const svgR = W.render(chart, { signGlyphs: A.SIGN_GLYPHS, seed: 42, uid: "t3", reducedMotion: true });
check("reduced-motion render carries the static class", svgR.includes("fw-static"));
check("reduced-motion render is the complete wheel (nothing withheld)",
  svgR.includes("fw-cusp") && svgR.includes(">ASC<") && svgR.includes("fw-planet-g"));
const css = fs.readFileSync("./styles.css", "utf8");
check("styles.css stills the wheel under prefers-reduced-motion",
  css.includes("@media (prefers-reduced-motion: reduce)") && css.includes(".fw-static"));
check("styles.css defines the staged keyframes",
  ["@keyframes fwDraw", "@keyframes fwFade", "@keyframes fwSettle", "@keyframes fwTw"]
    .every((k) => css.includes(k)));

/* --- Wiring: the Chart page loads and uses the module --- */
const html = fs.readFileSync("./index.html", "utf8");
check("index.html loads wheel.js before chart.js",
  html.indexOf("wheel.js") > -1 && html.indexOf("wheel.js") < html.indexOf("chart.js"));
const chartJs = fs.readFileSync("./chart.js", "utf8");
check("chart.js renders through FateWheel", chartJs.includes("FateWheel.render"));

console.log(failures ? failures + " FAILURES" : "ALL CHECKS PASSED");
process.exit(failures ? 1 : 0);
