/* The Emporium — Fate Daily's shopfront for REAL digital products only.
   Lawful digital goods, no physical inventory, no invented prices, and
   no checkout except the site's own verified Council flow (linked, not
   duplicated). Every product below exists today: the Council reading
   (live, $4.99 via the verified Worker checkout), the complete digital
   78-card deck (free, in the Arcana and at deck.html), the Archives
   library (free), the University (Module 1 free; enrollment paused —
   stated, never sold around), and Fate Daily Editions (translations
   in progress, ledger public in the Archives). The astrological
   windows engine is retained: upcoming stations, ingresses and
   lunations computed in-browser from astro.js, labelled approximate. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./astro.js"));
  else root.FateShop = factory(root.FateAstro);
})(typeof self !== "undefined" ? self : this, function (Astro) {
  "use strict";
  var DAY = 86400000;
  var ADVERTISE_MIN_DAYS = 7, ADVERTISE_MAX_DAYS = 14;

  /* The real catalogue: digital products that exist today. price is
     present only where a real price exists; href always resolves to a
     working page or flow on this site. */
  var PRODUCTS = [
    { id: "council-reading", kind: "reading", name: "Council of Masters reading",
      price: 4.99, status: "available", href: "index.html#pricing",
      blurb: "The $4.99 one-off comparative reading: six astrologers and eight tarot masters on your chart and question, plus the twelve-month forecast for year-ahead buyers. Sold only through the verified checkout on the home page — this card links there; it does not take payment itself.",
      forWindows: ["mercury-retrograde", "mercury-direct", "eclipse", "new-moon", "full-moon"] },
    { id: "digital-deck", kind: "deck", name: "The Fate Daily Deck — 78 cards, digital",
      price: 0, status: "available", href: "deck.html",
      blurb: "The complete deck the Arcana reads with: all 78 cards with their upright and reversed meanings, browsable and searchable. Free, digital, yours to study with — the same deck behind every spread on this site.",
      forWindows: ["new-moon", "full-moon", "eclipse"] },
    { id: "archives-library", kind: "library", name: "The Archives library",
      price: 0, status: "available", href: "archives.html",
      blurb: "Primary sources reproduced entire from public-domain editions — the Tetrabiblos and Christian Astrology in full today, with the catalogue's sourcing notes for the rest.",
      forWindows: ["venus-ingress", "mars-ingress"] },
    { id: "university", kind: "course", name: "The University — full school",
      price: null, status: "paused", href: "school.html",
      blurb: "Forty lessons across seven modules with the capstone. Module 1 is free now. Enrollment is paused — no price is printed because none can be charged until paid access verifies end to end.",
      forWindows: [] },
    { id: "editions", kind: "translations", name: "Fate Daily Editions — our own translations",
      price: null, status: "in-progress", href: "archives.html#editions",
      blurb: "Where no lawful complete English edition exists, we translate the primary works ourselves from public-domain originals — interlinear, with the completeness ledger public in the Archives. In progress; nothing here is sold or promised by a date.",
      forWindows: [] }
  ];

  function meanNodeLon(date) { /* mean lunar node, degrees */
    var T = (Astro.julianDay(date) - 2451545.0) / 36525;
    var lon = 125.04452 - 1934.136261 * T;
    return ((lon % 360) + 360) % 360;
  }
  function nodeDistance(sunLon, date) {
    var node = meanNodeLon(date);
    return Math.min(Astro.separation(sunLon, node), Astro.separation(sunLon, node + 180));
  }

  /* Scan daily; refine lunations by elongation sign change. */
  function upcomingWindows(from, days) {
    from = from || new Date(); days = days || 180;
    var out = [], prev = null;
    for (var i = 0; i <= days; i++) {
      var date = new Date(from.getTime() + i * DAY);
      var lons = Astro.longitudes(date);
      var cur = { date: date, lons: lons,
        elong: ((lons.Moon - lons.Sun) % 360 + 360) % 360,
        mercuryRetro: !!(lons._retro && lons._retro.Mercury),
        venusSign: Astro.signOf(lons.Venus), marsSign: Astro.signOf(lons.Mars) };
      if (prev) {
        if (cur.mercuryRetro && !prev.mercuryRetro)
          out.push(mk("mercury-retrograde", "Mercury turns retrograde", date, "in " + Astro.signOf(lons.Mercury)));
        if (!cur.mercuryRetro && prev.mercuryRetro)
          out.push(mk("mercury-direct", "Mercury turns direct", date, "in " + Astro.signOf(lons.Mercury)));
        if (cur.venusSign !== prev.venusSign)
          out.push(mk("venus-ingress", "Venus enters " + cur.venusSign, date, "love, money, taste shift sign"));
        if (cur.marsSign !== prev.marsSign)
          out.push(mk("mars-ingress", "Mars enters " + cur.marsSign, date, "drive and desire shift sign"));
        /* New Moon: elongation wraps 360->0. Full: crosses 180. */
        if (prev.elong > 300 && cur.elong < 60) lunation(out, "new-moon", "New Moon", date, lons);
        if (prev.elong < 180 && cur.elong >= 180) lunation(out, "full-moon", "Full Moon", date, lons);
      }
      prev = cur;
    }
    return out.sort(function (a, b) { return a.date - b.date; });
  }
  function lunation(out, type, label, date, lons) {
    var dist = nodeDistance(lons.Sun, date);
    var eclipse = dist < 18;
    out.push(mk(eclipse ? "eclipse" : type,
      label + " in " + Astro.signOf(lons.Moon) + (eclipse ? " — eclipse season" : ""),
      date, eclipse ? "Sun within " + Math.round(dist) + "° of a lunar node (approximate)" : "lunation"));
  }
  function mk(type, title, date, note) {
    return { type: type, title: title, date: date, note: note,
      advertiseFrom: new Date(date.getTime() - ADVERTISE_MAX_DAYS * DAY),
      advertiseUntil: new Date(date.getTime() - ADVERTISE_MIN_DAYS * DAY) };
  }
  function windowStatus(w, now) {
    now = now || new Date();
    if (now >= w.advertiseFrom && now <= w.advertiseUntil) return "advertise-now";
    if (now < w.advertiseFrom) return "upcoming";
    if (now < w.date) return "last-days";
    return "live-or-passed";
  }
  function productsFor(type) {
    return PRODUCTS.filter(function (p) { return p.forWindows.indexOf(type) >= 0; });
  }
  function fmt(d) {
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function productHTML(p) {
    var cta;
    if (p.status === "available" && p.price != null && p.price > 0) {
      cta = '<p class="shop-status">$' + p.price.toFixed(2) + ' — one payment</p>' +
        '<a class="btn btn-gold" href="' + esc(p.href) + '">Get it on the home page</a>' +
        '<p class="tiny">Checkout runs through the verified Council flow; this card never takes payment itself.</p>';
    } else if (p.status === "available") {
      cta = '<p class="shop-status">Free</p><a class="btn" href="' + esc(p.href) + '">Open it</a>';
    } else if (p.status === "paused") {
      cta = '<p class="shop-status">Enrollment paused — not for sale today</p>' +
        '<a class="btn" href="' + esc(p.href) + '">Study the free module</a>';
    } else {
      cta = '<p class="shop-status">In progress — see the public ledger</p>' +
        '<a class="btn" href="' + esc(p.href) + '">Follow the work</a>';
    }
    return '<article class="shop-card"><p class="eyebrow">' + esc(p.kind) + '</p><h3>' + esc(p.name) +
      '</h3><p class="muted">' + esc(p.blurb) + '</p>' + cta + '</article>';
  }
  function render(el, now) {
    now = now || new Date();
    var windows = upcomingWindows(now, 180).slice(0, 12);
    var html = '<p class="notice"><strong>The Emporium sells only what exists:</strong> digital products, ' +
      'lawful editions, real prices. No physical inventory, no placeholder goods, and the only checkout ' +
      'is the verified Council flow on the home page.</p>';
    html += '<h3>The catalogue</h3><div class="shop-grid">' +
      PRODUCTS.map(productHTML).join("") + '</div>';
    html += '<h3>The sky ahead — computed windows</h3>' +
      '<p class="muted">Stations, ingresses and lunations for the next six months, computed in your browser ' +
      '(approximate, from the same ephemeris the readings use). Readers time questions, spreads and study ' +
      'to these; the Emporium invents no urgency around them.</p><div class="shop-windows">';
    windows.forEach(function (w) {
      html += '<article class="shop-window"><p class="eyebrow">' + esc(w.type.replace(/-/g, " ")) +
        '</p><h4>' + esc(w.title) + '</h4>' +
        '<p class="muted">' + fmt(w.date) + ' · ' + esc(w.note) + '</p></article>';
    });
    html += '</div>';
    el.innerHTML = html;
    return windows;
  }

  var api = { PRODUCTS: PRODUCTS, upcomingWindows: upcomingWindows, windowStatus: windowStatus,
    productsFor: productsFor, productHTML: productHTML, render: render,
    ADVERTISE_MIN_DAYS: ADVERTISE_MIN_DAYS, ADVERTISE_MAX_DAYS: ADVERTISE_MAX_DAYS };
  if (typeof document !== "undefined") {
    var boot = function () { var el = document.getElementById("shop-app"); if (el) render(el); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  }
  return api;
});
