/* Fate Daily — You + Them: synastry comparison, detailed day by day.
   Calculation in synastry.js + astro.js, entirely in-browser. */
(function () {
  "use strict";
  var A = window.FateAstro, S = window.FateSynastry;
  if (!A || !S) return;
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  var CITIES = [
    ["Fargo, ND", 46.8772, -96.7898, "America/Chicago"],
    ["Minneapolis, MN", 44.9778, -93.2650, "America/Chicago"],
    ["Chicago, IL", 41.8781, -87.6298, "America/Chicago"],
    ["San Antonio, TX", 29.4241, -98.4936, "America/Chicago"],
    ["Houston, TX", 29.7604, -95.3698, "America/Chicago"],
    ["Dallas, TX", 32.7767, -96.7970, "America/Chicago"],
    ["New York, NY", 40.7128, -74.0060, "America/New_York"],
    ["Atlanta, GA", 33.7490, -84.3880, "America/New_York"],
    ["Miami, FL", 25.7617, -80.1918, "America/New_York"],
    ["Denver, CO", 39.7392, -104.9903, "America/Denver"],
    ["Phoenix, AZ", 33.4484, -112.0740, "America/Phoenix"],
    ["Los Angeles, CA", 34.0522, -118.2437, "America/Los_Angeles"],
    ["San Francisco, CA", 37.7749, -122.4194, "America/Los_Angeles"],
    ["Seattle, WA", 47.6062, -122.3321, "America/Los_Angeles"],
    ["London, UK", 51.5074, -0.1278, "Europe/London"],
    ["Custom place (enter coordinates)", null, null, null]
  ];

  function tzOffsetMs(tz, date) {
    var parts = new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit",
      day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit"
    }).formatToParts(date);
    var o = {};
    parts.forEach(function (p) { o[p.type] = Number(p.value); });
    return Date.UTC(o.year, o.month - 1, o.day, o.hour, o.minute, o.second) - date.getTime();
  }
  function localToUtc(y, mo, d, h, mi, tz) {
    var guess = Date.UTC(y, mo - 1, d, h, mi);
    var utc = guess - tzOffsetMs(tz, new Date(guess));
    return new Date(guess - tzOffsetMs(tz, new Date(utc)));
  }

  ["a", "b"].forEach(function (side) {
    var sel = $("cmp-" + side + "-city");
    CITIES.forEach(function (c, i) {
      var opt = document.createElement("option");
      opt.value = i; opt.textContent = c[0];
      sel.appendChild(opt);
    });
    function sync() { $("cmp-" + side + "-custom").hidden = !!CITIES[Number(sel.value)][3]; }
    sel.addEventListener("change", sync); sync();
    $("cmp-" + side + "-unknown").addEventListener("change", function () {
      $("cmp-" + side + "-time").disabled = this.checked;
    });
  });

  var startInput = $("cmp-start");
  var today = new Date();
  startInput.value = today.getFullYear() + "-" +
    String(today.getMonth() + 1).padStart(2, "0") + "-" +
    String(today.getDate()).padStart(2, "0");

  function readProfile(side, fallbackName) {
    var name = $("cmp-" + side + "-name").value.trim() || fallbackName;
    var parts = $("cmp-" + side + "-date").value.split("-").map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return { error: "Enter " + name + "'s birth date." };
    var timeKnown = !$("cmp-" + side + "-unknown").checked && !!$("cmp-" + side + "-time").value;
    var hm = timeKnown ? $("cmp-" + side + "-time").value.split(":").map(Number) : [12, 0];
    var city = CITIES[Number($("cmp-" + side + "-city").value)];
    var lat, lon, birthUtc;
    if (city[3]) {
      lat = city[1]; lon = city[2];
      birthUtc = localToUtc(parts[0], parts[1], parts[2], hm[0], hm[1], city[3]);
    } else {
      lat = parseFloat($("cmp-" + side + "-lat").value);
      lon = parseFloat($("cmp-" + side + "-lon").value);
      var offH = parseFloat($("cmp-" + side + "-offset").value);
      if ([lat, lon, offH].some(isNaN) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
        return { error: "Enter " + name + "'s birthplace latitude, longitude (west is negative), and UTC offset." };
      }
      birthUtc = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], hm[0], hm[1]) - offH * 3600000);
    }
    return { name: name, timeKnown: timeKnown,
      chart: A.natalChart(birthUtc, lat, lon, timeKnown) };
  }

  function bar(label, score, note) {
    return '<div class="cmp-bar-row"><span class="cmp-bar-label">' + label + "</span>" +
      '<span class="score-track cmp-track"><span class="score-fill" style="width:' + score + '%"></span></span>' +
      '<strong class="cmp-bar-score">' + score + "</strong>" +
      (note ? '<span class="tiny">' + note + "</span>" : "") + "</div>";
  }
  function fmtDate(iso) {
    var p = iso.split("-").map(Number);
    return new Date(Date.UTC(p[0], p[1] - 1, p[2]))
      .toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  }

  $("compare-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var out = $("compare-result");
    var pa = readProfile("a", "You"), pb = readProfile("b", "Them");
    if (pa.error || pb.error) {
      out.innerHTML = '<p class="notice">' + esc(pa.error || pb.error) + "</p>"; return;
    }
    var start = startInput.value || startInput.defaultValue;
    var days = Number($("cmp-days").value);
    var syn = S.synastry(pa.chart, pb.chart, pa.name, pb.name);
    var range = S.dailyRange(pa.chart, pb.chart, syn, start, days);
    var sc = syn.scores;

    var html = '<div class="reading-card chart-card"><div style="flex:1;min-width:0">';
    html += '<p class="orientation">Synastry &middot; two real charts &middot; day by day</p>';
    html += "<h3>" + esc(pa.name) + " + " + esc(pb.name) + "</h3>";
    html += '<div class="compat-head"><span class="compat-signs">' +
      esc(pa.chart.planets[0].sign) + " Sun &middot; " + esc(pa.chart.planets[1].sign) + " Moon" +
      "<br>" + esc(pb.chart.planets[0].sign) + " Sun &middot; " + esc(pb.chart.planets[1].sign) + " Moon</span>" +
      '<span class="compat-score">' + sc.overall + "<small>/100 overall</small></span></div>";
    html += '<div class="cmp-bars">' +
      bar("Love", sc.love) + bar("Communication", sc.communication) +
      bar("Money", sc.money) + bar("Harmony", sc.harmony) +
      bar("Tension", sc.tension, "higher = more friction") + "</div>";
    if (!pa.timeKnown || !pb.timeKnown) {
      html += '<p class="notice">A birth time is unknown, so that chart uses noon: the Moon may be off by up to ~6° and Rising-sign contacts are omitted for them.</p>';
    }
    html += '<p class="card-blunt">Best day in this stretch: ' + esc(range.best.weekday) +
      ", " + fmtDate(range.best.date) + " (" + range.best.scores.overall + "). Hardest: " +
      esc(range.hardest.weekday) + ", " + fmtDate(range.hardest.date) +
      " (" + range.hardest.scores.overall + ").</p>";

    html += '<h4 class="chart-subhead">Every day, the two of you</h4>';
    html += '<p class="muted">Each day, the transiting sky is checked against both birth charts. Tap a day for its full reading.</p>';
    range.days.forEach(function (d, i) {
      html += '<details class="cmp-day"' + (i === 0 ? " open" : "") + ">" +
        '<summary><span class="cmp-day-name">' + esc(d.weekday) + " " + fmtDate(d.date) + "</span>" +
        '<span class="cmp-day-score">' + d.scores.overall + "</span>" +
        '<span class="cmp-day-verdict">' + esc(d.verdict) + "</span></summary>" +
        '<div class="cmp-bars cmp-bars-small">' +
        bar("Love", d.scores.love) + bar("Talk", d.scores.communication) +
        bar("Money", d.scores.money) + bar("Harmony", d.scores.harmony) +
        bar("Tension", d.scores.tension) + "</div>" +
        "<p>" + esc(d.reading) + "</p>" +
        '<p class="tiny">' + esc(d.moonPhase.name) + " &middot; transiting Moon in " +
        esc(d.transiting[1].sign) + ", Venus in " + esc(d.transiting[3].sign) +
        ", Mars in " + esc(d.transiting[4].sign) + ".</p>" +
        (d.hits.length
          ? '<ul class="aspect-list">' + d.hits.slice(0, 6).map(function (h) {
              return "<li><strong>Transiting " + esc(h.transit) + "</strong> " + h.glyph + " " +
                esc(h.aspect.toLowerCase()) + " <strong>" + esc(h.person) + "'s " + esc(h.natal) +
                '</strong> <span class="muted">orb ' + h.orb.toFixed(1) + "°</span></li>";
            }).join("") + "</ul>"
          : "") +
        "</details>";
    });

    html += '<h4 class="chart-subhead">The strongest threads between your charts</h4>';
    html += '<ul class="aspect-list">' + syn.aspects.slice(0, 10).map(function (asp) {
      return "<li>" + esc(asp.reading) +
        ' <span class="muted">orb ' + asp.orb.toFixed(1) + "°</span></li>";
    }).join("") + "</ul>";

    html += '<h4 class="chart-subhead">Your composite chart</h4>';
    html += '<p class="muted">The midpoint chart — the relationship itself, as its own sky.</p>';
    html += '<div class="chart-table-wrap"><table class="chart-table"><thead><tr>' +
      "<th>Planet</th><th>Composite position</th></tr></thead><tbody>" +
      syn.composite.map(function (c) {
        return '<tr><td><span class="planet-glyph">' + c.glyph + "</span> " + c.name +
          "</td><td>" + esc(c.formatted) + "</td></tr>";
      }).join("") + "</tbody></table></div>";

    html += '<p class="tiny">Method: both natal charts computed in your browser from JPL Keplerian orbital elements (typically within a degree, usually far tighter; Moon ~0.3°). Synastry aspects use standard orbs; area scores are Fate Daily\'s weighted model over those aspects, calibrated so a typical pair scores near 50. Daily scores add that day\'s transits (12:00 UTC) to both charts. Birth data never leaves this page.</p>';
    html += "</div></div>";
    out.innerHTML = html;
    out.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
})();
