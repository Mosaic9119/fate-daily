/* Fate Daily — Tarot Greats UI. Interpretation in tarot-greats.js. */
(function () {
  "use strict";
  var T = window.FateTarotGreats;
  var deck = (typeof TAROT_DECK !== "undefined" && TAROT_DECK) || window.TAROT_DECK;
  if (!T || !deck || !deck.length) return;
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  var cardSel = $("tg-card");
  if (!cardSel) return;
  /* Mark the card select as genuinely chosen by the visitor. paid.js's
   * checkout gather trusts #tg-card only when data-touched is set, so
   * this select's untouched default (the first option, The Fool) can
   * never overwrite a card another flow already saved — e.g. the theme
   * card the 2027 quiz drew (Perplexity verification, Dec 29). */
  function markCardTouched() { cardSel.setAttribute("data-touched", "1"); }
  cardSel.addEventListener("change", markCardTouched);
  deck.forEach(function (card) {
    var opt = document.createElement("option");
    opt.value = card.name; opt.textContent = card.name;
    cardSel.appendChild(opt);
  });
  var today = new Date();
  $("tg-day").value = today.getFullYear() + "-" +
    String(today.getMonth() + 1).padStart(2, "0") + "-" +
    String(today.getDate()).padStart(2, "0");

  function toneMeter(tone) {
    var pct = Math.round(((tone + 2.5) / 5) * 100);
    return '<span class="score-track cmp-track greats-tone-track">' +
      '<span class="score-fill" style="width:' + pct + '%"></span></span>';
  }

  function render() {
    var out = $("tg-result");
    var card = deck.filter(function (c) { return c.name === cardSel.value; })[0] || deck[0];
    var reversed = $("tg-orientation").value === "reversed";
    var r = T.interpret(card, {
      reversed: reversed,
      question: $("tg-question").value,
      dayISO: $("tg-day").value,
      person: $("tg-person").value
    });
    var html = '<div class="reading-card chart-card"><div style="flex:1;min-width:0">';
    html += '<p class="orientation">Eight tarot masters &middot; one card &middot; your fate</p>';
    html += "<h3>" + esc(r.card.name) + " " + esc(r.card.orientation) + "</h3>";
    html += '<p class="card-blunt">' + esc(r.consensus.summary) + "</p>";
    html += '<p class="muted">Correspondences: <strong>' + esc(r.correspondences.summary) +
      "</strong></p>";
    html += '<div class="greats-grid tg-grid">';
    r.masters.forEach(function (m) {
      html += '<article class="greats-card tg-card">' +
        '<p class="orientation">' + esc(m.work) + " &middot; " + esc(m.era) + "</p>" +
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
    html += '<p class="tiny">These are modern readings written in each master\'s tradition and doctrine — they are not quotations. Correspondences follow Golden Dawn attributions (Hebrew letter, element, planet and sign for the trumps; suit element, sephirah and decan for the minors), with Thoth titles for the Crowley and Harris reading. Same card, day and person always give the same council.</p>';
    html += "</div></div>";
    out.innerHTML = html;
    out.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  $("tg-pull").addEventListener("click", function () {
    var p = T.pull(deck, $("tg-day").value, $("tg-person").value);
    cardSel.value = p.card.name;
    markCardTouched();
    $("tg-orientation").value = p.reversed ? "reversed" : "upright";
    render();
  });
  $("tg-form").addEventListener("submit", function (e) {
    e.preventDefault();
    markCardTouched();
    render();
  });
})();
