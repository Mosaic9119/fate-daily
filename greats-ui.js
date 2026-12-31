/* Fate Daily — Ancient Greats UI. Calculation in greats.js + astro.js. */
(function () {
  "use strict";
  var A = window.FateAstro, G = window.FateGreats;
  if (!A || !G) return;
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  var CITIES = window.FatePlaces.CITIES; // shared table: places.js
  var localToUtc = window.FatePlaces.localToUtc;

  var citySel = $("greats-city");
  CITIES.forEach(function (c, i) {
    var opt = document.createElement("option");
    opt.value = i; opt.textContent = c[0];
    citySel.appendChild(opt);
  });
  function syncCustom() { $("greats-custom").hidden = !!CITIES[Number(citySel.value)][3]; }
  citySel.addEventListener("change", function () {
    /* See chart.js: data-touched separates a deliberate pick from the
       city list's untouched opening entry (Fargo). */
    citySel.setAttribute("data-touched", "1");
    syncCustom();
  }); syncCustom();
  $("greats-unknown").addEventListener("change", function () {
    $("greats-time").disabled = this.checked;
  });
  var today = new Date();
  $("greats-day").value = today.getFullYear() + "-" +
    String(today.getMonth() + 1).padStart(2, "0") + "-" +
    String(today.getDate()).padStart(2, "0");

  /* Daily tarot card for this person on this day: deterministic hash of
     birth date + reading date over the full 78-card deck. */
  function dailyCard(birthISO, dayISO) {
    var deck = (typeof TAROT_DECK !== "undefined" && TAROT_DECK) || window.TAROT_DECK;
    if (!deck || !deck.length) return null;
    var s = birthISO + "|" + dayISO, h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    var card = deck[Math.abs(h) % deck.length];
    var reversed = (Math.abs(h >> 8) % 4) === 0;
    return { name: card.name + (reversed ? " reversed" : ""),
      meaning: reversed ? card.reversed : card.upright };
  }

  function toneMeter(tone) {
    var pct = Math.round(((tone + 2.5) / 5) * 100);
    return '<span class="score-track cmp-track greats-tone-track">' +
      '<span class="score-fill" style="width:' + pct + '%"></span></span>';
  }

  $("greats-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var out = $("greats-result");
    var name = $("greats-name").value.trim() || "You";
    var birthISO = $("greats-date").value;
    var parts = birthISO.split("-").map(Number);
    var dayISO = $("greats-day").value;
    if (parts.length !== 3 || parts.some(isNaN) || !dayISO) {
      out.innerHTML = '<p class="notice">Enter a birth date and the day to read.</p>'; return;
    }
    var timeKnown = !$("greats-unknown").checked && !!$("greats-time").value;
    var hm = timeKnown ? $("greats-time").value.split(":").map(Number) : [12, 0];
    var city = CITIES[Number(citySel.value)];
    var placeLabel = city[3] ? city[0] : "Custom place";
    /* Same rule as chart.js (Perplexity PASS re-check, Dec 29 evening):
       a birth time with the city list untouched must not silently
       become a Fargo chart — ask for the birthplace. No birth time:
       proceed, with the place used labeled in the result. */
    if (timeKnown && city[3] && citySel.getAttribute("data-touched") !== "1") {
      out.innerHTML = '<p class="notice">You entered a birth time but have not picked a birthplace. The masters read your Rising sign, sect and houses from the birthplace, so pick yours above — the list opens on Fargo, ND only as a starting point, and an untouched list is not a choice. If you were born in Fargo, choose Fargo, ND and read again.</p>';
      return;
    }
    var lat, lon, birthUtc;
    if (city[3]) {
      lat = city[1]; lon = city[2];
      birthUtc = localToUtc(parts[0], parts[1], parts[2], hm[0], hm[1], city[3]);
    } else {
      lat = parseFloat($("greats-lat").value);
      lon = parseFloat($("greats-lon").value);
      var offH = parseFloat($("greats-offset").value);
      if ([lat, lon, offH].some(isNaN) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
        out.innerHTML = '<p class="notice">Enter birthplace latitude, longitude (west is negative), and UTC offset.</p>';
        return;
      }
      birthUtc = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], hm[0], hm[1]) - offH * 3600000);
    }
    var chart = A.natalChart(birthUtc, lat, lon, timeKnown);
    var card = dailyCard(birthISO, dayISO);
    var r = G.interpret(chart, birthUtc, dayISO, card ? card.name : null);
    var dayLabel = new Date(dayISO + "T12:00:00Z").toLocaleDateString("en-US",
      { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

    var html = '<div class="reading-card chart-card"><div style="flex:1;min-width:0">';
    html += '<p class="orientation">Six ancient masters &middot; one chart &middot; one day &middot; ' + esc(placeLabel) + '</p>';
    html += "<h3>" + esc(name) + " — " + esc(dayLabel) + "</h3>";
    html += '<p class="card-blunt">' + esc(r.consensus.summary) + "</p>";
    html += '<p class="muted">' + esc(chart.planets[0].sign) + " Sun &middot; " +
      esc(chart.planets[1].sign) + " Moon" +
      (chart.ascendant ? " &middot; " + esc(chart.ascendant.sign) + " Rising" : "") +
      " &middot; " + esc(r.moonPhase.name) + " today" +
      (card ? " &middot; daily card: <strong>" + esc(card.name) + "</strong> — " + esc(card.meaning) : "") +
      "</p>";
    if (!timeKnown) {
      html += '<p class="notice">Birth time unknown: sect, Lot of Fortune, profections and Rising-sign testimony are withheld, and the masters say so where it matters.</p>';
    }
    html += '<div class="greats-grid">';
    r.masters.forEach(function (m) {
      html += '<article class="greats-card">' +
        '<p class="orientation">' + esc(m.work) + "</p>" +
        "<h4>" + esc(m.name) + "</h4>" +
        '<p class="greats-method">' + esc(m.method) + "</p>" +
        '<div class="cmp-bar-row"><span class="cmp-bar-label">' + esc(m.toneWord) + "</span>" +
        toneMeter(m.tone) + "</div>" +
        "<p>" + esc(m.reading) + "</p>" +
        '<p class="greats-factors">' + m.keyFactors.map(function (f) {
          return "<span>" + esc(f) + "</span>";
        }).join("") + "</p>" +
        (m.source ? '<p class="source-line"><span>Method source</span> ' +
          esc(m.source) + "</p>" : "") + "</article>";
    });
    html += "</div>";
    html += '<p class="tiny">These are modern readings written in each master\'s method and tradition, computed from your real chart and that day\'s transits — they are not quotations from the masters. Planetary positions are calculated in your browser from JPL Keplerian orbital elements (typically within a degree, usually far tighter; Moon ~0.3°). Whole-sign houses, traditional rulers. Birth data never leaves this page.</p>';
    html += "</div></div>";
    out.innerHTML = html;
    out.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
})();
