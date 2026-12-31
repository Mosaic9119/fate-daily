/* Fate Daily — natal chart UI. All calculation in astro.js (in-browser). */
(function () {
  "use strict";
  var A = window.FateAstro;
  if (!A) return;
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  var CITIES = window.FatePlaces.CITIES; // shared table: places.js

  var PLANET_MEANING = {
    Sun: "identity and vitality", Moon: "feelings and instinct",
    Mercury: "mind and speech", Venus: "love and values",
    Mars: "drive and desire", Jupiter: "growth and luck",
    Saturn: "discipline and lessons", Uranus: "change and rebellion",
    Neptune: "dreams and dissolution"
  };
  var SIGN_KEYWORD = {
    Aries: "bold and direct", Taurus: "steady and sensual", Gemini: "curious and quick",
    Cancer: "protective and intuitive", Leo: "warm and expressive", Virgo: "precise and devoted",
    Libra: "graceful and fair", Scorpio: "intense and private", Sagittarius: "honest and roaming",
    Capricorn: "ambitious and patient", Aquarius: "original and humane", Pisces: "compassionate and dreamy"
  };
  var HOUSE_AREA = ["self and appearance","money and possessions","mind and siblings",
    "home and roots","pleasure and children","health and routine","partnership",
    "shared resources and rebirth","travel and belief","career and reputation",
    "friends and hopes","the unseen and rest"];

  var localToUtc = window.FatePlaces.localToUtc; // shared: places.js

  var citySel = $("chart-city");
  CITIES.forEach(function (c, i) {
    var opt = document.createElement("option");
    opt.value = i; opt.textContent = c[0];
    citySel.appendChild(opt);
  });
  function syncCustom() {
    var c = CITIES[Number(citySel.value)];
    $("chart-custom").hidden = !!c[3];
  }
  citySel.addEventListener("change", function () {
    /* An untouched list is not a choice: the checkout gather in paid.js
       reads this flag to tell a deliberate pick (even a deliberate
       Fargo) from the list's untouched opening entry. */
    citySel.setAttribute("data-touched", "1");
    syncCustom();
  });
  syncCustom();

  $("chart-unknown-time").addEventListener("change", function () {
    $("chart-time").disabled = this.checked;
  });

  function wheelSvg(chart) {
    var cx = 200, cy = 200, rOut = 188, rSign = 158, rPlanet = 128;
    // Ascendant on the left (9 o'clock), signs run counter-clockwise.
    var ascLon = chart.ascendant ? chart.ascendant.lon : 0;
    function pt(lon, r) {
      var ang = (180 - (lon - ascLon)) * Math.PI / 180;
      return [cx + r * Math.cos(ang), cy - r * Math.sin(ang)];
    }
    var s = '<svg class="chart-wheel" viewBox="0 0 400 400" role="img" aria-label="Natal chart wheel">';
    s += '<circle cx="200" cy="200" r="' + rOut + '" class="wheel-ring"/>';
    s += '<circle cx="200" cy="200" r="140" class="wheel-ring"/>';
    s += '<circle cx="200" cy="200" r="104" class="wheel-ring faint"/>';
    for (var i = 0; i < 12; i++) {
      var lon = i * 30;
      var p1 = pt(lon, 140), p2 = pt(lon, rOut);
      s += '<line x1="' + p1[0].toFixed(1) + '" y1="' + p1[1].toFixed(1) +
           '" x2="' + p2[0].toFixed(1) + '" y2="' + p2[1].toFixed(1) + '" class="wheel-spoke"/>';
      var g = pt(lon + 15, rSign);
      s += '<text x="' + g[0].toFixed(1) + '" y="' + (g[1] + 7).toFixed(1) +
           '" class="wheel-sign">' + A.SIGN_GLYPHS[i] + "</text>";
      if (chart.ascendant) {
        var h = pt(chart.ascendant.lon - (chart.ascendant.lon % 30) + i * 30 + 15, 118);
        s += '<text x="' + h[0].toFixed(1) + '" y="' + (h[1] + 4).toFixed(1) +
             '" class="wheel-house">' + (i + 1) + "</text>";
      }
    }
    if (chart.ascendant) {
      var a1 = pt(chart.ascendant.lon, 104), a2 = pt(chart.ascendant.lon, rOut);
      s += '<line x1="' + a1[0].toFixed(1) + '" y1="' + a1[1].toFixed(1) + '" x2="' +
           a2[0].toFixed(1) + '" y2="' + a2[1].toFixed(1) + '" class="wheel-angle"/>';
      s += '<text x="14" y="196" class="wheel-angle-label">ASC</text>';
      var m1 = pt(chart.midheaven.lon, 104), m2 = pt(chart.midheaven.lon, rOut);
      s += '<line x1="' + m1[0].toFixed(1) + '" y1="' + m1[1].toFixed(1) + '" x2="' +
           m2[0].toFixed(1) + '" y2="' + m2[1].toFixed(1) + '" class="wheel-angle"/>';
      var ml = pt(chart.midheaven.lon, 196);
      s += '<text x="' + ml[0].toFixed(1) + '" y="' + ml[1].toFixed(1) + '" class="wheel-angle-label">MC</text>';
    }
    chart.planets.forEach(function (p) {
      var pos = pt(p.lon, rPlanet);
      var tick1 = pt(p.lon, 140), tick2 = pt(p.lon, 148);
      s += '<line x1="' + tick1[0].toFixed(1) + '" y1="' + tick1[1].toFixed(1) + '" x2="' +
           tick2[0].toFixed(1) + '" y2="' + tick2[1].toFixed(1) + '" class="wheel-spoke"/>';
      s += '<text x="' + pos[0].toFixed(1) + '" y="' + (pos[1] + 7).toFixed(1) +
           '" class="wheel-planet"><title>' + p.name + " " + esc(p.formatted) + "</title>" +
           p.glyph + "</text>";
    });
    s += '<text x="200" y="194" class="wheel-center">FATE</text>';
    s += '<text x="200" y="216" class="wheel-center">DAILY</text>';
    return s + "</svg>";
  }

  function aspectLine(a, prefix) {
    return "<li><strong>" + esc(prefix + a.a) + "</strong> " + a.glyph + " " +
      esc(a.aspect.toLowerCase()) + " <strong>" + esc(a.b) + "</strong>" +
      ' <span class="muted">orb ' + a.orb.toFixed(1) + "°</span></li>";
  }

  $("chart-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var out = $("chart-result");
    var dateVal = $("chart-date").value;
    var parts = dateVal.split("-").map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) {
      out.innerHTML = '<p class="notice">Enter your birth date.</p>'; return;
    }
    var timeKnown = !$("chart-unknown-time").checked && !!$("chart-time").value;
    var hm = timeKnown ? $("chart-time").value.split(":").map(Number) : [12, 0];
    var city = CITIES[Number(citySel.value)];
    var placeLabel = city[3] ? city[0] : "Custom place";
    /* Perplexity PASS re-check, Dec 29 evening: a birth TIME entered
       with the city list never touched silently produced a Fargo chart
       — Rising sign and houses are calculated FROM the birthplace, so
       an untouched default is not a choice (the same rule the paid
       flow's buildReading follows: no place + known time = angles
       withheld and the page asks). Ask for the place instead. With no
       birth time the place only shifts the noon conversion, so the
       chart proceeds and the place used is labeled in the result. */
    if (timeKnown && city[3] && citySel.getAttribute("data-touched") !== "1") {
      out.innerHTML = '<p class="notice">You entered a birth time but have not picked a birthplace. Your Rising sign and houses are calculated from the birthplace, so pick yours above — the list opens on Fargo, ND only as a starting point, and an untouched list is not a choice. If you were born in Fargo, choose Fargo, ND and calculate again.</p>';
      return;
    }
    var lat, lon, birthUtc;
    if (city[3]) {
      lat = city[1]; lon = city[2];
      birthUtc = localToUtc(parts[0], parts[1], parts[2], hm[0], hm[1], city[3]);
    } else {
      lat = parseFloat($("chart-lat").value);
      lon = parseFloat($("chart-lon").value);
      var offH = parseFloat($("chart-offset").value);
      if ([lat, lon, offH].some(isNaN) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
        out.innerHTML = '<p class="notice">Enter latitude (-90 to 90), longitude (-180 to 180, west is negative), and UTC offset in hours.</p>';
        return;
      }
      birthUtc = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], hm[0], hm[1]) - offH * 3600000);
    }

    var chart = A.natalChart(birthUtc, lat, lon, timeKnown);
    var byName = {};
    chart.planets.forEach(function (p) { byName[p.name] = p; });
    var phase = A.moonPhase(birthUtc);
    var tr = A.transits(chart, new Date());

    var html = '<div class="reading-card chart-card"><div style="flex:1;min-width:0">';
    html += '<p class="orientation">Your natal chart &middot; ' + esc(placeLabel) + ' &middot; tropical &middot; whole-sign houses</p>';
    html += "<h3>" + esc(byName.Sun.sign) + " Sun &middot; " + esc(byName.Moon.sign) + " Moon" +
      (chart.ascendant ? " &middot; " + esc(chart.ascendant.sign) + " Rising" : "") + "</h3>";
    html += '<p class="card-blunt">Calculated from the real sky at your first breath — not a date-range table.</p>';
    html += wheelSvg(chart);
    if (chart.ascendant) {
      html += '<p><strong>Ascendant</strong> ' + esc(chart.ascendant.formatted) +
        ' &middot; <strong>Midheaven</strong> ' + esc(chart.midheaven.formatted) + "</p>";
    } else {
      html += '<p class="notice">Birth time unknown: planets are shown for noon, so the Moon may be off by up to ~6°, and Rising sign and houses need a birth time.</p>';
    }
    html += '<p><strong>Born under a ' + esc(phase.name) + "</strong> (" +
      Math.round(phase.illumination * 100) + "% illuminated).</p>";

    html += '<div class="chart-table-wrap"><table class="chart-table"><thead><tr>' +
      "<th>Planet</th><th>Position</th>" + (chart.ascendant ? "<th>House</th>" : "") +
      "<th>Reading</th></tr></thead><tbody>";
    chart.planets.forEach(function (p) {
      html += "<tr><td><span class=\"planet-glyph\">" + p.glyph + "</span> " + p.name +
        (p.retrograde ? ' <span class="retro" title="Retrograde">R</span>' : "") + "</td>" +
        "<td>" + esc(p.formatted) + "</td>" +
        (chart.ascendant ? "<td>" + p.house + "</td>" : "") +
        '<td class="muted">Your ' + PLANET_MEANING[p.name] + ", " + SIGN_KEYWORD[p.sign] +
        (chart.ascendant ? ", playing out in " + HOUSE_AREA[p.house - 1] : "") + ".</td></tr>";
    });
    html += "</tbody></table></div>";

    if (chart.aspects.length) {
      html += "<h4 class=\"chart-subhead\">Natal aspects</h4><ul class=\"aspect-list\">" +
        chart.aspects.slice(0, 10).map(function (a) { return aspectLine(a, ""); }).join("") + "</ul>";
    }
    html += "<h4 class=\"chart-subhead\">Today's transits to your chart</h4>";
    html += '<p class="muted">The sky right now: ' + tr.transiting.map(function (p) {
      return p.glyph + " " + esc(p.formatted) + (p.retrograde ? " R" : "");
    }).join(" &middot; ") + "</p>";
    html += tr.aspects.length
      ? '<ul class="aspect-list">' + tr.aspects.slice(0, 8).map(function (a) {
          return aspectLine(a, "Transiting ");
        }).join("") + "</ul>"
      : '<p class="muted">No exact transits within orb today. A quiet sky.</p>';
    html += '<p class="tiny">Method: planetary positions computed in your browser from JPL Keplerian orbital elements (valid 1800–2050, typically within a degree, usually far tighter); Moon from a lunar series (~0.3°); Rising sign from local sidereal time at your birthplace. Whole-sign houses. The one-line reading beside each planet is keyed to the classical doctrine: the planet\'s nature and the sign\'s quality as Ptolemy sets them out (Tetrabiblos, Book I — the natures and qualities of the planets), read in the topic of its house from the twelve places (Manilius, Astronomica, Book II — the twelve places of the chart). Short plain-words summaries in that doctrine, not quotations; the masters\' full sourced readings of a chart live in the Greats and Council sections. Your birth data never leaves this page.</p>';
    html += "</div></div>";
    out.innerHTML = html;
    out.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
})();
