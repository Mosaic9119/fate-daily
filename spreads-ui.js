/* spreads-ui.js — Arcana spreads UI on index.html (positions-based). */
(function () {
  "use strict";
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function init() {
    var btn = $("spread-draw"), out = $("spread-result");
    if (!btn || !out || !window.FateSpreads || !window.TAROT_DECK) return;
    btn.addEventListener("click", function () {
      var spreadId = $("spread-kind").value;
      var variant = $("spread-variant").value;
      var question = $("spread-question").value || "";
      var dayISO = new Date().toISOString().slice(0, 10);
      var drawn = window.FateSpreads.readSpread(window.TAROT_DECK, spreadId, {
        question: question, dayISO: dayISO, person: "You", variant: variant
      });
      if (!drawn) { out.innerHTML = '<p class="muted">The spread could not be drawn.</p>'; return; }
      var html = '<h3>' + esc(drawn.spreadName) + (variant === "marseille" ? " · Marseille titles" : "") + "</h3>" +
        '<p class="muted">Whole-spread pass first: ' + esc(drawn.demographics.summary) + "</p>" +
        '<p class="source-line"><span>Sources</span> Each card\'s short meaning is a plain-words ' +
        'summary drawn from the eight traditions\' doctrines — Etteilla, Lévi, Papus, Waite, ' +
        'Smith, Crowley &amp; Harris, Jodorowsky, Pollack; the eight masters\' own readings of ' +
        'your significator, each with its work cited, are given in the council below. The ' +
        'whole-spread composition pass (trumps, suits and courts before keywords) follows the ' +
        'method taught in the University, Module 7. Summaries in those doctrines, not quotations.</p>' +
        drawn.cards.map(function (c) {
          var art = (typeof FateCardArt !== "undefined" && FateCardArt.face) ? FateCardArt.face(c.cardId) : null;
          return '<div class="doctrine-box">' +
            (art ? '<img class="spread-art' + (c.reversed ? " rev" : "") + '" src="' + art + '" alt="" loading="lazy" onerror="this.remove()">' : "") +
            '<p class="verdict-label">' + esc(c.position) + " — " + esc(c.positionMeaning) + "</p>" +
            "<p><strong>" + esc(c.displayName) + (c.reversed ? " (reversed)" : "") + "</strong></p>" +
            '<p class="muted">' + esc(c.meaning) + "</p></div>";
        }).join("");
      if (drawn.council) {
        html += '<h3>The eight masters on your significator — ' + esc(drawn.cards[0].displayName) + "</h3>" +
          '<div class="verdict-pair">' + drawn.council.masters.map(function (m) {
            return '<div class="master-card"><p class="verdict-label">' + esc(m.name) + "</p><p>" + esc(m.reading) + "</p>" +
              (m.source ? '<p class="source-line"><span>Method source</span> ' + esc(m.source) + "</p>" : "") + "</div>";
          }).join("") + "</div>";
      }
      out.innerHTML = html;
      out.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
