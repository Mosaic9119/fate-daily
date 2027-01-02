/* Fate Daily — the animated chart wheel (FateWheel).
 *
 * A reusable SVG natal wheel rendered from astro.js's own computed
 * chart (FateAstro.natalChart) — the same calculation the Chart page
 * table prints. There is no second engine here: this module only
 * turns a finished chart into geometry and markup.
 *
 * What it draws (house style: midnight navy, antique gold, no emoji):
 *   - a night sky behind the wheel: deep-navy radial gradient, a
 *     code-generated star field (seeded, so a given chart always
 *     gets the same sky), a few stars twinkling slowly, and a soft
 *     gold halo at the wheel's rim;
 *   - the sign ring with glyphs and 5-degree ticks;
 *   - whole-sign house divisions and house numbers, the Ascendant
 *     and Midheaven lines and labels — ONLY when the chart carries
 *     angles (a known birth time at a resolved birthplace);
 *   - planet glyphs at their computed longitudes with degree labels
 *     and a tick on the ring at each true longitude. When two
 *     planets stand too close for their glyphs to share the arc
 *     (a tight conjunction), the later glyph is displaced along the
 *     arc — the standard chart-drawing convention — while its tick,
 *     its degree label and its aspect chords keep the true
 *     longitude;
 *   - aspect chords between the planets, styled by aspect type in
 *     gold-family tones, drawn last.
 *
 * Animation: on render the wheel draws itself in sequence — sky,
 * rings, spokes and sign glyphs, cusps and angles, planets settling
 * one by one, aspect chords threading through last — about 2.4s in
 * all. Every animated element's FINAL state is its natural state and
 * the keyframes only describe where it comes from, so under
 * prefers-reduced-motion (or the .fw-static class) the wheel simply
 * appears, complete and still, stars included.
 *
 * Honesty rules (standing): a chart without angles renders with no
 * cusps, no house numbers and no ASC/MC — houses need a birth time,
 * and this module never invents them. The Chart page prints the
 * standing note beside the wheel in that case.
 *
 * Reuse: the order box and the rebuilt Ask can render the same
 * wheel from the same chart object later; only the Chart page birth
 * flow is wired today (chart.js).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(root);
  else root.FateWheel = factory(root);
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";

  var SIZE = 400, C = 200;
  var R_OUT = 190;      // outer edge of the sign ring
  var R_SIGN = 174;     // sign glyphs
  var R_SIGN_IN = 158;  // inner edge of the sign ring
  var R_PLANET = 140;   // planet glyphs
  var R_HOUSE = 110;    // house numbers
  var R_ASPECT = 100;   // aspect disc / chord endpoints
  var MIN_SEP = 11;     // degrees of arc kept between neighbouring glyphs
  var MAX_ASPECTS = 12; // chords drawn, tightest orbs first

  var ASPECT_CLASS = {
    Conjunction: "fw-asp-conj", Sextile: "fw-asp-sext", Square: "fw-asp-sq",
    Trine: "fw-asp-tri", Opposition: "fw-asp-opp"
  };

  function r1(x) { return Math.round(x * 10) / 10; }
  function norm360(x) { x = x % 360; return x < 0 ? x + 360 : x; }

  /* Wheel position for an ecliptic longitude, stated in the
   * chart's own terms: the Ascendant sits at the left (9 o'clock);
   * a longitude 90° ahead of the Ascendant sits at the BOTTOM (the
   * IC direction), 180° ahead at the right (the Descendant), 270°
   * ahead at the TOP (the Midheaven direction); longitudes advance
   * counter-clockwise around the wheel, the way every printed wheel
   * reads. With no Ascendant the wheel is unrotated (0° Aries at
   * the left). In screen coordinates (y down) that is
   * x = C − r·cos θ, y = C + r·sin θ for θ = lon − ascLon.
   * (First cut had y = C − r·sin and so flipped the wheel
   * vertically — ASC+90° plotted at the top and the Midheaven
   * below center. Astra's correction, Jan 1 2027.) */
  function point(lon, r, ascLon) {
    var ang = (180 - (lon - ascLon)) * Math.PI / 180;
    return { x: r1(C + r * Math.cos(ang)), y: r1(C + r * Math.sin(ang)) };
  }
  function lineLen(x1, y1, x2, y2) {
    var dx = x2 - x1, dy = y2 - y1;
    return r1(Math.sqrt(dx * dx + dy * dy));
  }

  /* Deterministic PRNG (mulberry32) — the sky is generated, never
   * an image, and a given seed always draws the same stars. */
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* The star field: modest count for a phone, varied size and
   * opacity, a tenth of them gold, seven set to twinkle slowly. */
  function starField(seed, count) {
    var rnd = mulberry32(seed == null ? 20270101 : seed);
    var n = count == null ? 84 : count;
    var stars = [];
    for (var i = 0; i < n; i++) {
      var gold = rnd() < 0.12;
      stars.push({
        x: r1(rnd() * SIZE), y: r1(rnd() * SIZE),
        r: r1(0.5 + rnd() * 1.1),
        fill: gold ? "#EAD9AE" : "#FFFDF5",
        opacity: r1(0.25 + rnd() * 0.6),
        twinkle: false, dur: 0, delay: 0
      });
    }
    var picked = {};
    for (var k = 0; k < 7; k++) {
      var idx = Math.floor(rnd() * n);
      if (picked[idx]) continue;
      picked[idx] = true;
      stars[idx].twinkle = true;
      stars[idx].r = r1(Math.max(stars[idx].r, 1.2));
      stars[idx].dur = r1(3 + rnd() * 2.5);
      stars[idx].delay = Math.round(rnd() * 3000);
    }
    return stars;
  }

  /* Display longitudes for the glyphs: sorted, then each glyph is
   * pushed along the arc until it stands at least MIN_SEP from its
   * neighbour. The walk starts just after the widest empty arc so
   * the pushes never wrap into the first glyph. Ticks, degree
   * labels and chords are NOT displaced — they keep the truth. */
  function displayLongitudes(planets) {
    var sorted = planets.slice().sort(function (a, b) { return a.lon - b.lon; });
    var n = sorted.length, start = 0, widest = -1;
    for (var i = 0; i < n; i++) {
      var gap = norm360(sorted[(i + 1) % n].lon - sorted[i].lon);
      if (gap > widest) { widest = gap; start = (i + 1) % n; }
    }
    var out = {}, prev = null;
    for (var k = 0; k < n; k++) {
      var p = sorted[(start + k) % n];
      var disp;
      // Work on an unwrapped axis anchored at the first planet.
      if (k === 0) disp = p.lon;
      else {
        disp = p.lon + 360 * Math.floor((prev - p.lon) / 360 + 0.5);
        if (disp < prev) disp += 360;
        if (disp - prev < MIN_SEP) disp = prev + MIN_SEP;
      }
      out[p.name] = norm360(disp);
      prev = disp;
    }
    return out;
  }

  function degreeLabel(lon) {
    var d = norm360(lon) % 30;
    var whole = Math.floor(d), min = Math.floor((d - whole) * 60);
    return whole + "°" + (min < 10 ? "0" : "") + min + "′";
  }

  /* Pure geometry for one chart. chart is a FateAstro.natalChart
   * result; signGlyphs is FateAstro.SIGN_GLYPHS. No DOM, no state —
   * the test suites assert against this directly. */
  function geometry(chart, signGlyphs, opts) {
    opts = opts || {};
    var ascLon = chart.ascendant ? chart.ascendant.lon : 0;
    var hasAngles = !!chart.ascendant;
    var g = {
      ascLon: ascLon, hasAngles: hasAngles,
      rings: [
        { r: R_OUT, cls: "fw-ring", delay: 100, dur: 700 },
        { r: R_SIGN_IN, cls: "fw-ring", delay: 250, dur: 700 },
        { r: R_ASPECT, cls: "fw-ring fw-ring-disc", delay: 400, dur: 600 }
      ],
      spokes: [], ticks: [], signGlyphs: [], cusps: null,
      houseNumbers: null, angles: null, planets: [], aspects: [],
      stars: starField(opts.seed, opts.starCount)
    };
    g.rings.forEach(function (ring) { ring.len = r1(2 * Math.PI * ring.r); });

    var i, lon, p1, p2;
    for (i = 0; i < 12; i++) {
      lon = i * 30;
      p1 = point(lon, R_SIGN_IN, ascLon); p2 = point(lon, R_OUT, ascLon);
      g.spokes.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y,
        delay: 500 + i * 35, dur: 450, len: lineLen(p1.x, p1.y, p2.x, p2.y) });
      var gp = point(lon + 15, R_SIGN, ascLon);
      g.signGlyphs.push({ glyph: signGlyphs[i], x: gp.x, y: gp.y, delay: 650 + i * 45 });
      for (var t = 5; t < 30; t += 5) {
        var tp1 = point(lon + t, R_SIGN_IN, ascLon);
        var tp2 = point(lon + t, R_SIGN_IN + (t % 10 === 0 ? 8 : 5), ascLon);
        g.ticks.push({ x1: tp1.x, y1: tp1.y, x2: tp2.x, y2: tp2.y });
      }
    }

    if (hasAngles) {
      g.cusps = []; g.houseNumbers = [];
      var ascSignStart = chart.ascendant.lon - (chart.ascendant.lon % 30);
      for (i = 0; i < 12; i++) {
        lon = i * 30;
        p1 = point(lon, R_ASPECT + 4, ascLon); p2 = point(lon, R_SIGN_IN - 2, ascLon);
        g.cusps.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y,
          delay: 950 + i * 30, dur: 400, len: lineLen(p1.x, p1.y, p2.x, p2.y) });
        var hp = point(ascSignStart + i * 30 + 15, R_HOUSE, ascLon);
        g.houseNumbers.push({ n: i + 1, x: hp.x, y: hp.y, delay: 1150 + i * 30 });
      }
      var a1 = point(chart.ascendant.lon, R_ASPECT, ascLon);
      var a2 = point(chart.ascendant.lon, R_OUT, ascLon);
      var m1 = point(chart.midheaven.lon, R_ASPECT, ascLon);
      var m2 = point(chart.midheaven.lon, R_OUT, ascLon);
      var ml = point(chart.midheaven.lon, 196, ascLon);
      g.angles = {
        asc: { x1: a1.x, y1: a1.y, x2: a2.x, y2: a2.y, len: lineLen(a1.x, a1.y, a2.x, a2.y) },
        mc: { x1: m1.x, y1: m1.y, x2: m2.x, y2: m2.y, len: lineLen(m1.x, m1.y, m2.x, m2.y) },
        ascLabel: { x: 14, y: 196 },
        mcLabel: { x: ml.x, y: ml.y },
        delay: 1000, dur: 500, labelDelay: 1400
      };
    }

    var disp = displayLongitudes(chart.planets);
    var byName = {};
    chart.planets.forEach(function (p) { byName[p.name] = p; });
    chart.planets.forEach(function (p, idx) {
      var dLon = disp[p.name];
      var pos = point(dLon, R_PLANET, ascLon);
      var lab = point(dLon, R_PLANET - 16, ascLon);
      var tk1 = point(p.lon, R_SIGN_IN - 4, ascLon);
      var tk2 = point(p.lon, R_SIGN_IN + 1, ascLon);
      g.planets.push({
        name: p.name, glyph: p.glyph, lon: p.lon, displayLon: dLon,
        retrograde: !!p.retrograde,
        x: pos.x, y: pos.y, labelX: lab.x, labelY: lab.y,
        degLabel: degreeLabel(p.lon),
        tick: { x1: tk1.x, y1: tk1.y, x2: tk2.x, y2: tk2.y },
        delay: 1150 + idx * 65
      });
    });

    var aspects = (chart.aspects || []).slice(0, MAX_ASPECTS);
    aspects.forEach(function (a, k) {
      var pa = byName[a.a], pb = byName[a.b];
      if (!pa || !pb) return;
      var ca = point(pa.lon, R_ASPECT, ascLon);
      var cb = point(pb.lon, R_ASPECT, ascLon);
      g.aspects.push({
        a: a.a, b: a.b, type: a.aspect, cls: ASPECT_CLASS[a.aspect] || "fw-asp-sext",
        x1: ca.x, y1: ca.y, x2: cb.x, y2: cb.y,
        delay: 1600 + k * 35, dur: 450, len: lineLen(ca.x, ca.y, cb.x, cb.y)
      });
    });
    return g;
  }

  var uidCounter = 0;
  function prefersReduced(opts) {
    if (opts && typeof opts.reducedMotion === "boolean") return opts.reducedMotion;
    try {
      return !!(root && root.matchMedia &&
        root.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch (e) { return false; }
  }

  /* The full SVG markup for one chart. opts: {signGlyphs, seed,
   * starCount, uid, reducedMotion}. */
  function render(chart, opts) {
    opts = opts || {};
    var signGlyphs = opts.signGlyphs ||
      (root && root.FateAstro ? root.FateAstro.SIGN_GLYPHS : null);
    if (!signGlyphs) throw new Error("FateWheel.render: signGlyphs required");
    var uid = opts.uid != null ? String(opts.uid) : String(++uidCounter);
    var g = geometry(chart, signGlyphs, opts);
    var skyId = "fwSky" + uid, haloId = "fwHalo" + uid;
    var s = '<svg class="chart-wheel fw-svg' + (prefersReduced(opts) ? " fw-static" : "") +
      '" viewBox="0 0 400 400" role="img" aria-label="Animated natal chart wheel">';
    s += "<defs>" +
      '<radialGradient id="' + skyId + '" cx="50%" cy="42%" r="78%">' +
      '<stop offset="0%" stop-color="#1B2A52"/><stop offset="46%" stop-color="#101B3A"/>' +
      '<stop offset="100%" stop-color="#060A1A"/></radialGradient>' +
      '<radialGradient id="' + haloId + '" gradientUnits="userSpaceOnUse" cx="200" cy="200" r="199">' +
      '<stop offset="0%" stop-color="rgba(212,175,103,0)"/><stop offset="80%" stop-color="rgba(212,175,103,0)"/>' +
      '<stop offset="91%" stop-color="rgba(212,175,103,.20)"/><stop offset="100%" stop-color="rgba(212,175,103,0)"/>' +
      "</radialGradient></defs>";
    s += '<rect class="fw-sky" width="400" height="400" fill="url(#' + skyId + ')"/>';
    s += '<g class="fw-stars">';
    g.stars.forEach(function (st) {
      s += '<circle cx="' + st.x + '" cy="' + st.y + '" r="' + st.r + '" fill="' + st.fill +
        '" opacity="' + st.opacity + '"' +
        (st.twinkle ? ' class="fw-tw" style="--o:' + st.opacity + ";--dur:" + st.dur +
          "s;--d:" + st.delay + 'ms"' : "") + "/>";
    });
    s += "</g>";
    s += '<circle class="fw-halo fw-fade" cx="200" cy="200" r="199" fill="url(#' + haloId + ')" style="--d:200ms"/>';
    g.rings.forEach(function (ring) {
      s += '<circle cx="200" cy="200" r="' + ring.r + '" class="' + ring.cls + ' fw-draw" pathLength="100" ' +
        'style="--len:100;--d:' + ring.delay + "ms;--dur:" + ring.dur + 'ms"/>';
    });
    g.spokes.forEach(function (sp) {
      s += '<line x1="' + sp.x1 + '" y1="' + sp.y1 + '" x2="' + sp.x2 + '" y2="' + sp.y2 +
        '" class="fw-spoke fw-draw" style="--len:' + sp.len + ";--d:" + sp.delay + "ms;--dur:" + sp.dur + 'ms"/>';
    });
    s += '<g class="fw-fade" style="--d:700ms">';
    g.ticks.forEach(function (t) {
      s += '<line x1="' + t.x1 + '" y1="' + t.y1 + '" x2="' + t.x2 + '" y2="' + t.y2 + '" class="fw-tick"/>';
    });
    s += "</g>";
    g.signGlyphs.forEach(function (sg) {
      s += '<text x="' + sg.x + '" y="' + (sg.y + 7) + '" class="fw-sign fw-fade" style="--d:' +
        sg.delay + 'ms">' + sg.glyph + "</text>";
    });
    if (g.cusps) {
      g.cusps.forEach(function (cu) {
        s += '<line x1="' + cu.x1 + '" y1="' + cu.y1 + '" x2="' + cu.x2 + '" y2="' + cu.y2 +
          '" class="fw-cusp fw-draw" style="--len:' + cu.len + ";--d:" + cu.delay + "ms;--dur:" + cu.dur + 'ms"/>';
      });
      g.houseNumbers.forEach(function (h) {
        s += '<text x="' + h.x + '" y="' + (h.y + 4) + '" class="fw-house fw-fade" style="--d:' +
          h.delay + 'ms">' + h.n + "</text>";
      });
    }
    if (g.angles) {
      var an = g.angles;
      s += '<line x1="' + an.asc.x1 + '" y1="' + an.asc.y1 + '" x2="' + an.asc.x2 + '" y2="' + an.asc.y2 +
        '" class="fw-angle fw-draw" style="--len:' + an.asc.len + ";--d:" + an.delay + "ms;--dur:" + an.dur + 'ms"/>';
      s += '<line x1="' + an.mc.x1 + '" y1="' + an.mc.y1 + '" x2="' + an.mc.x2 + '" y2="' + an.mc.y2 +
        '" class="fw-angle fw-draw" style="--len:' + an.mc.len + ";--d:" + (an.delay + 80) + "ms;--dur:" + an.dur + 'ms"/>';
      s += '<text x="' + an.ascLabel.x + '" y="' + an.ascLabel.y + '" class="fw-angle-label fw-fade" style="--d:' +
        an.labelDelay + 'ms">ASC</text>';
      s += '<text x="' + an.mcLabel.x + '" y="' + an.mcLabel.y + '" class="fw-angle-label fw-fade" style="--d:' +
        an.labelDelay + 'ms">MC</text>';
    }
    g.aspects.forEach(function (a) {
      s += '<line x1="' + a.x1 + '" y1="' + a.y1 + '" x2="' + a.x2 + '" y2="' + a.y2 +
        '" class="fw-asp ' + a.cls + ' fw-draw" style="--len:' + a.len + ";--d:" + a.delay +
        "ms;--dur:" + a.dur + 'ms"/>';
    });
    g.planets.forEach(function (p) {
      s += '<line x1="' + p.tick.x1 + '" y1="' + p.tick.y1 + '" x2="' + p.tick.x2 + '" y2="' + p.tick.y2 +
        '" class="fw-tick fw-fade" style="--d:' + (p.delay + 80) + 'ms"/>';
      s += '<g class="fw-planet-g" style="--d:' + p.delay + 'ms">' +
        '<text x="' + p.x + '" y="' + (p.y + 7) + '" class="fw-planet"><title>' +
        p.name + "</title>" + p.glyph + "</text>" +
        '<text x="' + p.labelX + '" y="' + (p.labelY + 3) + '" class="fw-deg">' +
        p.degLabel + (p.retrograde ? " R" : "") + "</text></g>";
    });
    s += '<text x="200" y="194" class="fw-center fw-fade" style="--d:1500ms">FATE</text>';
    s += '<text x="200" y="216" class="fw-center fw-fade" style="--d:1500ms">DAILY</text>';
    return s + "</svg>";
  }

  var api = {
    SIZE: SIZE, CENTER: C,
    RADII: { out: R_OUT, sign: R_SIGN, signIn: R_SIGN_IN, planet: R_PLANET,
      house: R_HOUSE, aspect: R_ASPECT },
    point: point, starField: starField, displayLongitudes: displayLongitudes,
    degreeLabel: degreeLabel, geometry: geometry, render: render
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.FateWheel = api;
  return api;
});
