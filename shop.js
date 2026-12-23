/* Fate Daily Shop concept: crystals, amulets and ritual objects timed
   1-2 weeks BEFORE the astrological window they are for, so they arrive
   before Mercury retrograde, an eclipse, a Venus or Mars transit.
   HONEST STATE: concept only. No inventory, no prices, nothing for sale.
   Product slots are placeholders with an affiliate-ready shape: fill
   affiliateUrl + merchant + disclosure when a real partner exists and
   the card becomes a labelled affiliate link. Never invent a price.
   Windows are computed in-browser from astro.js longitudes (approximate,
   labelled as such): Mercury retrograde stations, Venus/Mars sign
   ingresses, New/Full Moons, eclipse-season flags near the lunar nodes. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./astro.js"));
  else root.FateShop = factory(root.FateAstro);
})(typeof self !== "undefined" ? self : this, function (Astro) {
  "use strict";
  var DAY = 86400000;
  var ADVERTISE_MIN_DAYS = 7, ADVERTISE_MAX_DAYS = 14;

  /* Placeholder catalogue. price/inventory intentionally absent. */
  var PRODUCTS = [
    { id: "mercury-clarity-kit", kind: "crystal", name: "Mercury clarity crystal (placeholder)",
      forWindows: ["mercury-retrograde"], tradition: "Fluorite / clear quartz in modern crystal lore for focus and clear communication.",
      affiliateUrl: "", merchant: "", status: "placeholder" },
    { id: "mercury-amulet", kind: "amulet", name: "Mercury amulet (placeholder)",
      forWindows: ["mercury-retrograde"], tradition: "Planetary amulets are an old electional practice: made or chosen under the planet's hour and dignity.",
      affiliateUrl: "", merchant: "", status: "placeholder" },
    { id: "eclipse-grounding-stone", kind: "crystal", name: "Eclipse grounding stone (placeholder)",
      forWindows: ["eclipse", "full-moon", "new-moon"], tradition: "Black tourmaline / obsidian in modern lore for grounding through intense lunations.",
      affiliateUrl: "", merchant: "", status: "placeholder" },
    { id: "venus-rose-quartz", kind: "crystal", name: "Venus rose quartz (placeholder)",
      forWindows: ["venus-ingress"], tradition: "Rose quartz in modern lore for love and softness; Venus rules Taurus and Libra.",
      affiliateUrl: "", merchant: "", status: "placeholder" },
    { id: "venus-amulet", kind: "amulet", name: "Venus amulet (placeholder)",
      forWindows: ["venus-ingress"], tradition: "Copper is Venus's metal in the old planetary-metal correspondence.",
      affiliateUrl: "", merchant: "", status: "placeholder" },
    { id: "mars-carnelian", kind: "crystal", name: "Mars carnelian (placeholder)",
      forWindows: ["mars-ingress"], tradition: "Carnelian / red jasper in modern lore for drive and courage; Mars rules Aries and Scorpio.",
      affiliateUrl: "", merchant: "", status: "placeholder" },
    { id: "mars-iron-amulet", kind: "amulet", name: "Mars amulet (placeholder)",
      forWindows: ["mars-ingress"], tradition: "Iron is Mars's metal in the old planetary-metal correspondence.",
      affiliateUrl: "", merchant: "", status: "placeholder" },
    { id: "moon-selenite", kind: "crystal", name: "Moon selenite (placeholder)",
      forWindows: ["new-moon", "full-moon"], tradition: "Selenite / moonstone in modern lore, named for the Moon herself.",
      affiliateUrl: "", merchant: "", status: "placeholder" },
    { id: "ritual-candle-set", kind: "ritual", name: "Planetary candle set (placeholder)",
      forWindows: ["mercury-retrograde", "eclipse", "venus-ingress", "mars-ingress", "new-moon", "full-moon"],
      tradition: "Coloured candles by planetary correspondence, a staple of modern ritual practice.",
      affiliateUrl: "", merchant: "", status: "placeholder" },
    { id: "tarot-cloth-deck", kind: "ritual", name: "Tarot cloth and deck (placeholder)",
      forWindows: ["new-moon", "full-moon", "eclipse"],
      tradition: "A reading cloth and a Marseille or Waite-Smith deck, for the School practice lessons.",
      affiliateUrl: "", merchant: "", status: "placeholder" }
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
    var cta = p.affiliateUrl
      ? '<a class="btn btn-gold" href="' + esc(p.affiliateUrl) + '" rel="sponsored noopener" target="_blank">View at ' + esc(p.merchant || "partner") + '</a>' +
        '<p class="tiny">Affiliate link: Fate Daily may earn a commission at no extra cost to you.</p>'
      : '<p class="shop-status">Placeholder — not for sale yet. No price, no inventory.</p>';
    return '<article class="shop-card"><p class="eyebrow">' + esc(p.kind) + '</p><h3>' + esc(p.name) +
      '</h3><p class="muted">' + esc(p.tradition) + '</p>' + cta + '</article>';
  }
  function render(el, now) {
    now = now || new Date();
    var windows = upcomingWindows(now, 180).slice(0, 12);
    var html = '<p class="notice"><strong>Concept, honestly:</strong> nothing here is for sale yet — ' +
      'no inventory, no prices. The idea: crystals, amulets and ritual objects shown ' +
      '<strong>one to two weeks before</strong> the astrological window they are for, so they arrive in time. ' +
      'When real partners exist, cards become clearly labelled affiliate links. ' +
      'Crystal and amulet lore is tradition and entertainment, not a medical or guaranteed claim.</p>';
    html += '<h3>Upcoming windows — advertise 1–2 weeks ahead</h3><div class="shop-windows">';
    windows.forEach(function (w) {
      var st = windowStatus(w, now);
      html += '<article class="shop-window"><p class="eyebrow">' + esc(w.type.replace(/-/g, " ")) +
        (st === "advertise-now" ? ' · advertise now' : "") + '</p><h4>' + esc(w.title) + '</h4>' +
        '<p class="muted">' + fmt(w.date) + ' · ' + esc(w.note) + '</p>' +
        '<p class="tiny">Show products ' + fmt(w.advertiseFrom) + ' – ' + fmt(w.advertiseUntil) +
        ' (14–7 days before).</p></article>';
    });
    html += '</div><h3>For the next window</h3>';
    var next = windows.filter(function (w) { return productsFor(w.type).length; })[0];
    if (next) {
      html += '<p class="muted">' + esc(next.title) + ', ' + fmt(next.date) + ':</p><div class="shop-grid">' +
        productsFor(next.type).map(productHTML).join("") + '</div>';
    }
    html += '<h3>Full placeholder catalogue</h3><div class="shop-grid">' +
      PRODUCTS.map(productHTML).join("") + '</div>';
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
