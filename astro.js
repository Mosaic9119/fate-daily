/* Fate Daily — real computed astrology, in-browser, no API.
 *
 * Method (documented accuracy):
 * - Planets Mercury–Neptune and the Sun: JPL "Keplerian Elements for
 *   Approximate Positions of the Major Planets" (Standish), Table 1,
 *   valid 1800–2050. Heliocentric ecliptic coordinates from orbital
 *   elements + Kepler's equation, converted to geocentric by subtracting
 *   Earth's position. Typical accuracy: arcminutes for Mercury–Mars,
 *   up to ~1 degree for the outer planets at the edges of the range.
 * - Moon: truncated Meeus periodic series (main terms). Accuracy ~0.3°.
 * - Ascendant/Midheaven: GMST -> local sidereal time + obliquity of the
 *   ecliptic. Accuracy is dominated by birth time/place accuracy:
 *   the Ascendant moves ~1° every 4 minutes of birth time.
 * - Houses: WHOLE SIGN (labelled as such in the UI).
 * - Tropical zodiac, mean ecliptic of date. No nutation/aberration
 *   correction (effect < 0.01°), Delta-T ignored (< ~1 minute of time).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.FateAstro = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var D2R = Math.PI / 180, R2D = 180 / Math.PI;
  function norm360(x) { x = x % 360; return x < 0 ? x + 360 : x; }
  function sind(x) { return Math.sin(x * D2R); }
  function cosd(x) { return Math.cos(x * D2R); }

  var SIGNS = ["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra",
    "Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
  var SIGN_GLYPHS = ["♈","♉","♊","♋","♌","♍","♎","♏","♐","♑","♒","♓"];

  function julianDay(date) { return date.getTime() / 86400000 + 2440587.5; }

  /* JPL Table 1: a(AU), e, I(deg), L(deg), long.peri(deg), long.node(deg)
     and rates per Julian century. */
  var ELEMENTS = {
    Mercury: [0.38709927,0.00000037, 0.20563593,0.00001906, 7.00497902,-0.00594749, 252.25032350,149472.67411175, 77.45779628,0.16047689, 48.33076593,-0.12534081],
    Venus:   [0.72333566,0.00000390, 0.00677672,-0.00004107, 3.39467605,-0.00078890, 181.97909950,58517.81538729, 131.60246718,0.00268329, 76.67984255,-0.27769418],
    Earth:   [1.00000261,0.00000562, 0.01671123,-0.00004392, -0.00001531,-0.01294668, 100.46457166,35999.37244981, 102.93768193,0.32327364, 0,0],
    Mars:    [1.52371034,0.00001847, 0.09339410,0.00007882, 1.84969142,-0.00813131, -4.55343205,19140.30268499, -23.94362959,0.44441088, 49.55953891,-0.29257343],
    Jupiter: [5.20288700,-0.00011607, 0.04838624,-0.00013253, 1.30439695,-0.00183714, 34.39644051,3034.74612775, 14.72847983,0.21252668, 100.47390909,0.20469106],
    Saturn:  [9.53667594,-0.00125060, 0.05386179,-0.00050991, 2.48599187,0.00193609, 49.95424423,1222.49362201, 92.59887831,-0.41897216, 113.66242448,-0.28867794],
    Uranus:  [19.18916464,-0.00196176, 0.04725744,-0.00004397, 0.77263783,-0.00242939, 313.23810451,428.48202785, 170.95427630,0.40805281, 74.01692503,0.04240589],
    Neptune: [30.06992276,0.00026291, 0.00859048,0.00005105, 1.77004347,0.00035372, -55.12002969,218.45945325, 44.96476227,-0.32241464, 131.78422574,-0.00508664]
  };

  function heliocentric(name, T) {
    var el = ELEMENTS[name];
    var a = el[0] + el[1] * T, e = el[2] + el[3] * T;
    var I = el[4] + el[5] * T, L = el[6] + el[7] * T;
    var peri = el[8] + el[9] * T, node = el[10] + el[11] * T;
    var argPeri = peri - node;
    var M = norm360(L - peri);
    // Solve Kepler E - e*sinE = M (degrees), Newton iterations.
    var E = M + e * R2D * sind(M);
    for (var i = 0; i < 12; i++) {
      var dE = (M - (E - e * R2D * sind(E))) / (1 - e * cosd(E));
      E += dE;
      if (Math.abs(dE) < 1e-9) break;
    }
    var xp = a * (cosd(E) - e);
    var yp = a * Math.sqrt(1 - e * e) * sind(E);
    var v = Math.atan2(yp, xp) * R2D;
    var r = Math.sqrt(xp * xp + yp * yp);
    var u = v + argPeri; // argument of latitude
    var x = r * (cosd(node) * cosd(u) - sind(node) * sind(u) * cosd(I));
    var y = r * (sind(node) * cosd(u) + cosd(node) * sind(u) * cosd(I));
    var z = r * (sind(u) * sind(I));
    return { x: x, y: y, z: z, r: r };
  }

  function moonLongitude(T) {
    var Lp = 218.3164477 + 481267.88123421 * T;
    var D  = 297.8501921 + 445267.1114034 * T;
    var M  = 357.5291092 + 35900.0502909 * T;
    var Mp = 134.9633964 + 477198.8675055 * T;
    var F  = 93.2720950 + 483202.0175233 * T;
    var lon = Lp
      + 6.289 * sind(Mp)
      + 1.274 * sind(2 * D - Mp)
      + 0.658 * sind(2 * D)
      + 0.214 * sind(2 * Mp)
      - 0.186 * sind(M)
      - 0.114 * sind(2 * F)
      + 0.059 * sind(2 * D - 2 * Mp)
      + 0.057 * sind(2 * D - M - Mp)
      + 0.053 * sind(2 * D + Mp)
      + 0.046 * sind(2 * D - M)
      + 0.041 * sind(Mp - M)
      - 0.035 * sind(D)
      - 0.031 * sind(Mp + M)
      - 0.015 * sind(2 * F - 2 * D)
      + 0.011 * sind(Mp - 4 * D);
    return norm360(lon);
  }

  var PLANETS = ["Sun","Moon","Mercury","Venus","Mars","Jupiter","Saturn","Uranus","Neptune"];
  var GLYPHS = { Sun:"☉", Moon:"☽", Mercury:"☿", Venus:"♀", Mars:"♂",
    Jupiter:"♃", Saturn:"♄", Uranus:"♅", Neptune:"♆" };

  /* Geocentric ecliptic longitudes (deg) for a JS Date (UTC instant). */
  function longitudes(date) {
    var JD = julianDay(date);
    var T = (JD - 2451545.0) / 36525;
    var earth = heliocentric("Earth", T);
    // JPL elements are referred to the J2000 ecliptic/equinox; tropical
    // astrology uses the equinox of date, so add general precession in
    // longitude (~1.40 deg/century). The Moon series is already of-date.
    var precession = 1.396971 * T + 0.0003086 * T * T;
    var out = {};
    out.Sun = norm360(Math.atan2(-earth.y, -earth.x) * R2D + precession);
    out.Moon = moonLongitude(T);
    ["Mercury","Venus","Mars","Jupiter","Saturn","Uranus","Neptune"].forEach(function (name) {
      var p = heliocentric(name, T);
      out[name] = norm360(Math.atan2(p.y - earth.y, p.x - earth.x) * R2D + precession);
    });
    // Retrograde: longitude decreasing over +/- 1 day.
    var before = {}, after = {};
    var d1 = new Date(date.getTime() - 86400000), d2 = new Date(date.getTime() + 86400000);
    // Avoid recursion cost blowup: only flag for Mercury..Neptune via finite diff of raw fn.
    out._retro = {};
    ["Mercury","Venus","Mars","Jupiter","Saturn","Uranus","Neptune"].forEach(function (name) {
      var Tb = (julianDay(d1) - 2451545.0) / 36525, Ta = (julianDay(d2) - 2451545.0) / 36525;
      var eb = heliocentric("Earth", Tb), ea = heliocentric("Earth", Ta);
      var pb = heliocentric(name, Tb), pa = heliocentric(name, Ta);
      var lb = norm360(Math.atan2(pb.y - eb.y, pb.x - eb.x) * R2D);
      var la = norm360(Math.atan2(pa.y - ea.y, pa.x - ea.x) * R2D);
      var diff = ((la - lb + 540) % 360) - 180;
      out._retro[name] = diff < 0;
    });
    return out;
  }

  function obliquity(T) { return 23.4392911 - 0.0130042 * T; }

  function gmstDeg(date) {
    var JD = julianDay(date);
    var T = (JD - 2451545.0) / 36525;
    return norm360(280.46061837 + 360.98564736629 * (JD - 2451545.0)
      + 0.000387933 * T * T - T * T * T / 38710000);
  }

  /* Ascendant & Midheaven ecliptic longitudes. lat/lon deg, lon east+. */
  function angles(date, lat, lon) {
    var T = (julianDay(date) - 2451545.0) / 36525;
    var eps = obliquity(T);
    var lst = norm360(gmstDeg(date) + lon); // RAMC in degrees
    var mc = norm360(Math.atan2(sind(lst), cosd(lst) * cosd(eps)) * R2D);
    var asc = norm360(Math.atan2(cosd(lst),
      -(sind(lst) * cosd(eps) + Math.tan(lat * D2R) * sind(eps))) * R2D);
    return { ascendant: asc, midheaven: mc, lst: lst, obliquity: eps };
  }

  function signOf(lon) { return SIGNS[Math.floor(norm360(lon) / 30)]; }
  function degInSign(lon) { return norm360(lon) % 30; }
  function formatLon(lon) {
    var d = degInSign(lon), whole = Math.floor(d), min = Math.floor((d - whole) * 60);
    return whole + "°" + (min < 10 ? "0" : "") + min + "′ " + signOf(lon);
  }

  var ASPECTS = [
    { name: "Conjunction", angle: 0, orb: 8, glyph: "☌" },
    { name: "Sextile", angle: 60, orb: 4, glyph: "⚹" },
    { name: "Square", angle: 90, orb: 6, glyph: "□" },
    { name: "Trine", angle: 120, orb: 6, glyph: "△" },
    { name: "Opposition", angle: 180, orb: 8, glyph: "☍" }
  ];
  function separation(a, b) {
    var d = Math.abs(norm360(a) - norm360(b)) % 360;
    return d > 180 ? 360 - d : d;
  }
  function findAspects(listA, listB, sameSet) {
    var out = [];
    listA.forEach(function (a, i) {
      listB.forEach(function (b, j) {
        if (sameSet && j <= i) return;
        var sep = separation(a.lon, b.lon);
        for (var k = 0; k < ASPECTS.length; k++) {
          var asp = ASPECTS[k];
          var orb = Math.abs(sep - asp.angle);
          var maxOrb = (a.name === "Sun" || a.name === "Moon" || b.name === "Sun" || b.name === "Moon")
            ? asp.orb : Math.max(3, asp.orb - 2);
          if (orb <= maxOrb) {
            out.push({ a: a.name, b: b.name, aspect: asp.name, glyph: asp.glyph,
              angle: asp.angle, orb: Math.round(orb * 10) / 10 });
            break;
          }
        }
      });
    });
    return out.sort(function (x, y) { return x.orb - y.orb; });
  }

  /* Full natal chart. date = UTC instant of birth; lat/lon of birthplace.
     timeKnown=false -> angles/houses omitted (unreliable). */
  function natalChart(date, lat, lon, timeKnown) {
    var lons = longitudes(date);
    var ang = timeKnown ? angles(date, lat, lon) : null;
    var ascSignIdx = ang ? Math.floor(norm360(ang.ascendant) / 30) : null;
    var planets = PLANETS.map(function (name) {
      var lonDeg = lons[name];
      var signIdx = Math.floor(norm360(lonDeg) / 30);
      return {
        name: name, glyph: GLYPHS[name], lon: lonDeg,
        sign: SIGNS[signIdx], signGlyph: SIGN_GLYPHS[signIdx],
        degree: degInSign(lonDeg), formatted: formatLon(lonDeg),
        house: ang ? ((signIdx - ascSignIdx + 12) % 12) + 1 : null, // whole sign
        retrograde: !!(lons._retro && lons._retro[name])
      };
    });
    return {
      planets: planets,
      ascendant: ang ? { lon: ang.ascendant, sign: signOf(ang.ascendant), formatted: formatLon(ang.ascendant) } : null,
      midheaven: ang ? { lon: ang.midheaven, sign: signOf(ang.midheaven), formatted: formatLon(ang.midheaven) } : null,
      houseSystem: "Whole sign",
      aspects: findAspects(planets, planets, true)
    };
  }

  /* Today's transiting planets aspecting natal planets. */
  function transits(natal, now) {
    var lons = longitudes(now || new Date());
    var transiting = PLANETS.map(function (name) {
      return { name: name, glyph: GLYPHS[name], lon: lons[name],
        sign: signOf(lons[name]), formatted: formatLon(lons[name]),
        retrograde: !!(lons._retro && lons._retro[name]) };
    });
    return { transiting: transiting, aspects: findAspects(transiting, natal.planets, false) };
  }

  function moonPhase(date) {
    var lons = longitudes(date);
    var elong = norm360(lons.Moon - lons.Sun);
    var illum = (1 - cosd(elong)) / 2;
    var names = ["New Moon","Waxing Crescent","First Quarter","Waxing Gibbous",
      "Full Moon","Waning Gibbous","Last Quarter","Waning Crescent"];
    return { elongation: elong, illumination: illum,
      name: names[Math.floor(((elong + 22.5) % 360) / 45)] };
  }

  return { SIGNS: SIGNS, SIGN_GLYPHS: SIGN_GLYPHS, PLANETS: PLANETS, GLYPHS: GLYPHS,
    ASPECTS: ASPECTS, findAspects: findAspects,
    julianDay: julianDay, longitudes: longitudes, angles: angles, gmstDeg: gmstDeg,
    signOf: signOf, formatLon: formatLon, natalChart: natalChart,
    transits: transits, moonPhase: moonPhase, separation: separation };
});
