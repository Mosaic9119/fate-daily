/* Fate Daily navigation (Dec 29 redesign, Perplexity's mockup as the
   reference of record, approved by Mosaic): ONE menu on every page — a
   bottom tab bar within thumb reach: Ask / Today / Chart / Tarot / More.
   Text labels only. Plain names in the menu; grand names stay on the
   page banners and headings (The Arcana, The University, ...).
   Groups existing sections into tab panels at runtime; every feature,
   id, price and link is preserved. Deep links (#chart, #daily, ...)
   open the right tab and scroll to the section. Back walks the tabs. */
(function () {
  "use strict";
  var GROUPS = [
    { id: "ask", label: "Ask", sections: ["verdict", "today-preview", "council-preview", "year2027", "empire"] },
    { id: "today", label: "Today", sections: ["daily"] },
    { id: "chart", label: "Chart", sections: ["chart-chooser", "chart", "compare", "compat", "zodiac", "greats"] },
    { id: "tarot", label: "Tarot", sections: ["tarot-head", "free", "tarot-greats"] },
    { id: "more", label: "More", sections: ["council", "synthesis", "archives", "pricing", "promise"] }
  ];
  var SECTION_TAB = {};
  GROUPS.forEach(function (g) { g.sections.forEach(function (s) { SECTION_TAB[s] = g.id; }); });
  /* Anchors that live inside a grouped section but carry their own id. */
  SECTION_TAB.spreads = "tarot";       /* spreads block inside #tarot-greats */
  SECTION_TAB.trust = "more";          /* trust anchor inside #promise */
  SECTION_TAB["book-of-fate"] = "more"; /* Book of Fate block inside #archives */
  /* Pre-redesign tab names keep working as deep links. */
  var TAB_ALIAS = { reading: "ask", daily: "today", school: "more" };

  function morePanelHTML() {
    var rooms = [
      { href: "school.html", art: "university", name: "School",
        desc: "Learn astrology and tarot from the pioneers — 40 lessons, first module free." },
      { href: "archives.html", art: "archives", name: "Archives",
        desc: "The masters' original books, reproduced entire — Tetrabiblos, Christian Astrology, and the Editions." },
      { href: "shop.html", art: "emporium", name: "Emporium",
        desc: "Digital products and editions." },
      { href: "journal.html", art: "journal", name: "Book of Fate",
        desc: "Your personal readings journal — kept on your device only." },
      { href: "circle.html", art: "circle", name: "Inner Circle",
        desc: "Membership and the readers' commons." }
    ];
    return '<section class="panel highlight" id="more-rooms">' +
      '<p class="eyebrow">Explore the Empire</p>' +
      '<h2>The rooms</h2>' +
      '<p class="muted">Everything beyond the daily reading, in one place.</p>' +
      '<div class="more-list">' +
      rooms.map(function (r) {
        return '<a class="more-item" href="' + r.href + '">' +
          '<img class="more-art" src="assets/rooms/engravings/' + r.art + '.webp" alt="" loading="lazy">' +
          '<span class="more-text"><strong>' + r.name + '</strong><span>' + r.desc + '</span></span>' +
          '<span class="more-arrow" aria-hidden="true">&rsaquo;</span></a>';
      }).join("") +
      '</div></section>';
  }

  function build() {
    var main = document.querySelector("main");
    if (!main || document.querySelector(".bottom-nav")) return;
    var bar = document.createElement("nav");
    bar.className = "bottom-nav";
    bar.setAttribute("role", "tablist");
    bar.setAttribute("aria-label", "Fate Daily");
    bar.innerHTML = GROUPS.map(function (g, i) {
      return '<button type="button" role="tab" class="bottom-nav-item" id="site-tab-' + g.id + '" data-tab="' + g.id +
        '" aria-controls="panel-' + g.id + '" aria-selected="' + (i === 0) + '"' +
        (i === 0 ? "" : ' tabindex="-1"') + ">" + g.label + "</button>";
    }).join("");
    document.body.appendChild(bar);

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
    /* Move sections in group order; anything ungrouped (the disclaimer)
       stays with Ask so nothing disappears. */
    GROUPS.forEach(function (g) {
      g.sections.forEach(function (id) {
        var el = document.getElementById(id);
        if (el) panels[g.id].appendChild(el);
      });
    });
    var moreRooms = document.createElement("div");
    moreRooms.innerHTML = morePanelHTML();
    panels.more.insertBefore(moreRooms.firstChild, panels.more.firstChild);
    Array.prototype.slice.call(main.children).forEach(function (el) {
      if (!el.classList.contains("tab-panel")) panels.ask.appendChild(el);
    });
    /* Ask order: hero first, then the rest as grouped. */
    var verdict = document.getElementById("verdict");
    if (verdict) panels.ask.insertBefore(verdict, panels.ask.firstChild);

    function activate(name, focus) {
      if (!panels[name]) name = "ask";
      GROUPS.forEach(function (g) {
        var btn = document.getElementById("site-tab-" + g.id);
        btn.setAttribute("aria-selected", g.id === name ? "true" : "false");
        btn.tabIndex = g.id === name ? 0 : -1;
        panels[g.id].hidden = g.id !== name;
      });
      if (focus) document.getElementById("site-tab-" + name).focus();
      return name;
    }
    function tabForHash(hash) {
      return SECTION_TAB[hash] || (panels[hash] ? hash : null) || TAB_ALIAS[hash] || null;
    }
    function fromHash(scroll) {
      var hash = location.hash.replace("#", "");
      var tab = tabForHash(hash);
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
    /* In-page anchor links (cards, previews, chooser) open the owning tab first. */
    document.addEventListener("click", function (ev) {
      var a = ev.target.closest ? ev.target.closest('a[href^="#"]') : null;
      if (!a) return;
      var hash = a.getAttribute("href").slice(1);
      var tab = tabForHash(hash);
      if (tab) {
        activate(tab);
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
