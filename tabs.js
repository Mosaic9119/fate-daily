/* Fate Daily site tabs: Reading / Chart / Tarot / School / Daily.
   Groups existing sections into tab panels at runtime; every feature,
   id, price and link is preserved. Deep links (#chart, #daily, ...)
   open the right tab and scroll to the section. */
(function () {
  "use strict";
  var GROUPS = [
    { id: "reading", label: "Reading", sections: ["verdict", "empire", "council", "synthesis", "archives", "year2027", "pricing", "promise"] },
    { id: "chart", label: "Chart", sections: ["chart", "greats", "compare", "compat", "zodiac"] },
    { id: "tarot", label: "Tarot", sections: ["free", "tarot-greats"] },
    { id: "school", label: "School", sections: [] },
    { id: "daily", label: "Daily", sections: ["daily"] }
  ];
  var SECTION_TAB = {};
  GROUPS.forEach(function (g) { g.sections.forEach(function (s) { SECTION_TAB[s] = g.id; }); });

  function schoolPanelHTML() {
    return '<section class="panel highlight" id="school-teaser">' +
      '<p class="eyebrow">Fate Daily School</p>' +
      '<h2>Learn it from the pioneers.</h2>' +
      '<p class="muted">Beginner astrology and tarot taught through the doctrines of the most notable themselves: ' +
      'Chaldeans and Babylonians to Lilly, Mamluk cards to Pollack, houses, nodes, aspects, dignities, ' +
      'and how each master actually read, step by step. 40 lessons, first module free.</p>' +
      '<p><a class="btn btn-gold" href="school.html">Open the School — first module free</a></p>' +
      '<p class="tiny">Paid modules are paused while access is being built properly. The $4.99 Council of Masters stays on the Reading tab.</p>' +
      '</section>';
  }

  function build() {
    var main = document.querySelector("main");
    if (!main || document.querySelector(".site-tabs")) return;
    var bar = document.createElement("div");
    bar.className = "site-tabs";
    bar.setAttribute("role", "tablist");
    bar.setAttribute("aria-label", "Fate Daily sections");
    bar.innerHTML = GROUPS.map(function (g, i) {
      return '<button type="button" role="tab" id="site-tab-' + g.id + '" data-tab="' + g.id +
        '" aria-controls="panel-' + g.id + '" aria-selected="' + (i === 0) + '"' +
        (i === 0 ? "" : ' tabindex="-1"') + ">" + g.label + "</button>";
    }).join("");
    main.parentNode.insertBefore(bar, main);

    var panels = {};
    GROUPS.forEach(function (g, i) {
      var panel = document.createElement("div");
      panel.className = "tab-panel";
      panel.id = "panel-" + g.id;
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", "site-tab-" + g.id);
      if (i !== 0) panel.hidden = true;
      main.appendChild(panel);
      panels[g.id] = panel;
    });
    /* Move sections in group order; anything ungrouped (disclaimer)
       stays with Reading so nothing disappears. */
    GROUPS.forEach(function (g) {
      g.sections.forEach(function (id) {
        var el = document.getElementById(id);
        if (el) panels[g.id].appendChild(el);
      });
    });
    panels.school.innerHTML = schoolPanelHTML();
    Array.prototype.slice.call(main.children).forEach(function (el) {
      if (!el.classList.contains("tab-panel")) panels.reading.appendChild(el);
    });
    /* Reading order: hero first, then the rest as authored. */
    var verdict = document.getElementById("verdict");
    if (verdict) panels.reading.insertBefore(verdict, panels.reading.firstChild);

    function activate(name, focus) {
      if (!panels[name]) name = "reading";
      GROUPS.forEach(function (g) {
        var btn = document.getElementById("site-tab-" + g.id);
        btn.setAttribute("aria-selected", g.id === name ? "true" : "false");
        btn.tabIndex = g.id === name ? 0 : -1;
        panels[g.id].hidden = g.id !== name;
      });
      if (focus) document.getElementById("site-tab-" + name).focus();
      return name;
    }
    function fromHash(scroll) {
      var hash = location.hash.replace("#", "");
      var tab = SECTION_TAB[hash] || (panels[hash] ? hash : null);
      if (!tab) return;
      activate(tab);
      if (scroll) {
        var target = document.getElementById(hash);
        if (target && target !== panels[tab]) target.scrollIntoView();
        else window.scrollTo(0, 0);
      }
    }
    /* Tab changes are real history entries (Dec 29 navigation brief, item 5):
       Back walks the tabs before it leaves the page. pushState fires no
       hashchange, so activation happens here directly; popstate below
       re-activates on traversal without pushing again. */
    function pushTab(name) {
      if (location.hash === "#" + name) return;
      try { history.pushState(null, "", "#" + name); } catch (e) {}
    }
    bar.addEventListener("click", function (ev) {
      var btn = ev.target.closest ? ev.target.closest("[data-tab]") : null;
      if (!btn) return;
      var name = activate(btn.getAttribute("data-tab"));
      pushTab(name);
      window.scrollTo(0, 0);
    });
    bar.addEventListener("keydown", function (ev) {
      if (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft") return;
      var cur = GROUPS.map(function (g) { return g.id; })
        .indexOf(bar.querySelector('[aria-selected="true"]').getAttribute("data-tab"));
      var next = GROUPS[(cur + (ev.key === "ArrowRight" ? 1 : GROUPS.length - 1)) % GROUPS.length].id;
      pushTab(activate(next, true));
    });
    /* In-page anchor links (nav, hero) open the owning tab first. */
    document.addEventListener("click", function (ev) {
      var a = ev.target.closest ? ev.target.closest('a[href^="#"]') : null;
      if (!a) return;
      var hash = a.getAttribute("href").slice(1);
      if (SECTION_TAB[hash] || panels[hash]) {
        activate(SECTION_TAB[hash] || hash);
        var target = document.getElementById(hash);
        if (target) setTimeout(function () { target.scrollIntoView(); }, 0);
      }
    });
    window.addEventListener("hashchange", function () { fromHash(true); });
    /* Back/Forward: re-activate whichever tab the restored hash names. */
    window.addEventListener("popstate", function () { fromHash(true); });
    fromHash(false);
  }

  var api = { GROUPS: GROUPS, SECTION_TAB: SECTION_TAB };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
    else build();
  }
})();
