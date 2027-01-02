/* Fate Daily navigation (Dec 29 redesign, Perplexity's mockup as the
   reference of record, approved by Mosaic): ONE menu on every page — a
   bottom tab bar within thumb reach: Ask / Today / Chart / Tarot / More.
   Each label carries the small gold line icon from Perplexity's mockup.
   Plain names in the menu; grand names stay on the page banners and
   headings (The Arcana, The University, ...).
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
  /* Bottom-bar icons (Dec 29 reconciliation round): a small gold line
     icon above each label, as in Perplexity's approved mockup — speech
     bubble, sun, chart wheel, fanned cards, three lines. Inline SVG,
     stroke follows the item's currentColor. */
  var ICONS = {
    ask: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
    today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.4"/><path d="M12 3v6.6M12 14.4V21M4.2 7.5l5.7 3.3M14.1 13.2l5.7 3.3M19.8 7.5l-5.7 3.3M9.9 13.2l-5.7 3.3"/></svg>',
    tarot: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="8.2" y="3.5" width="7.6" height="13" rx="1.4"/><rect x="8.2" y="3.5" width="7.6" height="13" rx="1.4" transform="rotate(-16 12 12)"/><rect x="8.2" y="3.5" width="7.6" height="13" rx="1.4" transform="rotate(16 12 12)"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>'
  };
  var SECTION_TAB = {};
  GROUPS.forEach(function (g) { g.sections.forEach(function (s) { SECTION_TAB[s] = g.id; }); });
  /* Anchors that live inside a grouped section but carry their own id. */
  SECTION_TAB.spreads = "tarot";       /* spreads block inside #tarot-greats */
  SECTION_TAB.trust = "more";          /* trust anchor inside #promise */
  SECTION_TAB["book-of-fate"] = "more"; /* Book of Fate block inside #archives */
  /* Pre-redesign tab names keep working as deep links. */
  var TAB_ALIAS = { reading: "ask", daily: "today", school: "more" };

  /* Tool screens (exact-app spec, point 9): on the Chart and Tarot tabs
     the root screen is the painting at the top + ONLY the choices; each
     tool opens as its own screen with a Back arrow, and device Back
     matches because opening a tool is a real history entry (below).
     Sections not named in the spec stay inside their tool's screen:
     the ancient greats and the sign finder ride with My chart; the
     compatibility check rides with Me + someone; spreads live inside
     the tarot-greats section, as before. */
  var SCREENS = {
    chart: { root: ["chart-chooser"], chart: ["chart", "greats", "zodiac"], compare: ["compare", "compat"] },
    tarot: { root: ["tarot-head"], free: ["free"], "tarot-greats": ["tarot-greats"] }
  };
  var SECTION_SCREEN = {
    "chart-chooser": ["chart", "root"], chart: ["chart", "chart"], greats: ["chart", "chart"],
    zodiac: ["chart", "chart"], compare: ["chart", "compare"], compat: ["chart", "compare"],
    "tarot-head": ["tarot", "root"], free: ["tarot", "free"],
    "tarot-greats": ["tarot", "tarot-greats"], spreads: ["tarot", "tarot-greats"]
  };
  var currentScreen = { chart: "root", tarot: "root" };
  /* How many tool screens were opened by in-session navigation (each is
     one history entry); the Back arrow unwinds them via history.back()
     and falls back to showing the root screen when there is nothing of
     ours to unwind (e.g. a fresh deep link straight into a tool). */
  var screenStack = 0;

  function morePanelHTML() {
    var rooms = [
      { href: "school.html", art: "university", name: "School",
        desc: "40 lessons in astrology and tarot." },
      { href: "archives.html", art: "archives", name: "Archives",
        desc: "Read the masters in the original." },
      { href: "shop.html", art: "emporium", name: "Emporium",
        desc: "Digital products and editions." },
      { href: "journal.html", art: "journal", name: "Book of Fate",
        desc: "Your private journal on this device." },
      { href: "circle.html", art: "circle", name: "Inner Circle",
        desc: "Members' posts and rooms." },
      { href: "account.html", art: "editions", name: "Account",
        desc: "Log in or create yours — your profile, your readings, your forum." }
    ];
    return '<section class="panel highlight" id="more-rooms">' +
      '<h2>More</h2>' +
      '<div class="more-list">' +
      rooms.map(function (r) {
        return '<a class="more-item" href="' + r.href + '">' +
          '<img class="more-art" src="assets/rooms/engravings/' + r.art + '.webp" alt="" loading="lazy">' +
          '<span class="more-text"><strong>' + r.name + '</strong><span>' + r.desc + '</span></span></a>';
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
        (i === 0 ? "" : ' tabindex="-1"') + '><span class="nav-ico" aria-hidden="true">' + ICONS[g.id] +
        '</span><span class="nav-label">' + g.label + "</span></button>";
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
    /* Move sections in group order; anything ungrouped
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

    /* Tool screens: show one screen per tab, hide the tab's others. */
    function showScreen(tab, screen) {
      var def = SCREENS[tab];
      if (!def || !def[screen]) return;
      currentScreen[tab] = screen;
      Object.keys(def).forEach(function (key) {
        def[key].forEach(function (id) {
          var el = document.getElementById(id);
          if (el) el.classList.toggle("screen-off", key !== screen);
        });
      });
    }
    showScreen("chart", "root");
    showScreen("tarot", "root");

    /* Back arrows at the head of each tool screen: return to the tab's
       choices, unwinding the history entry the tool opened with. */
    [["chart", "chart"], ["compare", "chart"], ["free", "tarot"], ["tarot-greats", "tarot"]]
      .forEach(function (pair) {
        var el = document.getElementById(pair[0]);
        if (!el) return;
        var b = document.createElement("button");
        b.type = "button";
        b.className = "tool-back";
        b.innerHTML = "&larr; Back";
        b.addEventListener("click", function () {
          if (screenStack > 0) history.back();
          else { showScreen(pair[1], "root"); window.scrollTo(0, 0); }
        });
        el.insertBefore(b, el.firstChild);
      });

    /* The 2027 quiz is ONE CARD on Ask that opens the quiz (point 7);
       the gate inside it is untouched. */
    var quizOpen = document.getElementById("quiz-open");
    var quizWrap = document.getElementById("quiz-wrap");
    if (quizOpen && quizWrap) {
      quizOpen.addEventListener("click", function () {
        quizWrap.hidden = false;
        quizOpen.hidden = true;
      });
    }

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
      var sc = SECTION_SCREEN[hash];
      if (sc) showScreen(sc[0], sc[1]);
      if (scroll) {
        var target = document.getElementById(hash);
        if (target && target !== panels[tab]) target.scrollIntoView();
        else window.scrollTo(0, 0);
      }
    }
    /* Tab changes are real history entries (Dec 29 navigation brief, item 5):
       Back walks the tabs before it leaves the page. pushState fires no
       hashchange, so activation happens here directly; popstate below
       re-activates on traversal without pushing again. Chart and Tarot
       push their ROOT screen's hash, so "#chart" stays free to mean the
       My-chart tool screen itself. */
    var TAB_HASH = { chart: "chart-chooser", tarot: "tarot-head" };
    function pushTab(name) {
      var h = "#" + (TAB_HASH[name] || name);
      if (location.hash === h) return;
      try { history.pushState({ fdTab: name, fdScreen: "root" }, "", h); } catch (e) {}
    }
    bar.addEventListener("click", function (ev) {
      var btn = ev.target.closest ? ev.target.closest("[data-tab]") : null;
      if (!btn) return;
      var name = activate(btn.getAttribute("data-tab"));
      if (SCREENS[name]) { showScreen(name, "root"); screenStack = 0; }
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
    /* In-page anchor links (cards, previews, chooser) open the owning tab
       first — and, on Chart/Tarot, the owning tool screen. Opening a tool
       from the root screen is one history entry (the browser's own hash
       entry), counted so the Back arrow can unwind it. */
    document.addEventListener("click", function (ev) {
      var a = ev.target.closest ? ev.target.closest('a[href^="#"]') : null;
      if (!a) return;
      var hash = a.getAttribute("href").slice(1);
      var tab = tabForHash(hash);
      if (tab) {
        activate(tab);
        var sc = SECTION_SCREEN[hash];
        if (sc) {
          if (sc[1] !== "root" && currentScreen[sc[0]] === "root") screenStack++;
          if (sc[1] === "root") screenStack = 0;
          showScreen(sc[0], sc[1]);
        }
        var target = document.getElementById(hash);
        if (target) setTimeout(function () { target.scrollIntoView(); }, 0);
      }
    });
    window.addEventListener("hashchange", function () { fromHash(true); });
    /* Back/Forward: a state we pushed names its tab and screen outright;
       anything else re-derives from the restored hash. Landing back on a
       root screen clears the tool-stack count. */
    window.addEventListener("popstate", function (ev) {
      var st = ev.state || {};
      if (st.fdTab && panels[st.fdTab]) {
        activate(st.fdTab);
        if (st.fdScreen && SCREENS[st.fdTab]) {
          showScreen(st.fdTab, st.fdScreen);
          if (st.fdScreen === "root") screenStack = 0;
        }
        window.scrollTo(0, 0);
        return;
      }
      var hash = location.hash.replace("#", "");
      var sc = SECTION_SCREEN[hash];
      if (sc && sc[1] === "root") screenStack = 0;
      fromHash(true);
    });
    fromHash(false);
  }

  var api = { GROUPS: GROUPS, SECTION_TAB: SECTION_TAB, SCREENS: SCREENS, SECTION_SCREEN: SECTION_SCREEN };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
    else build();
  }
})();

/* The front door's account entries (Mosaic, Dec 31, 2026, 19:45 CST):
   the top bar's Log in · Sign up and the hero's Log in / Create
   account buttons are static signed-out markup in index.html; this
   block swaps both spots to the member's account door when the
   session is live. It prefers the shared session module when the
   page loaded it (FateSession), and otherwise runs the same
   side-effect-free status probe the account doors run — /api first
   on fatedaily.app, the workers.dev origin as fallback. A guest, or
   an unreachable account service, leaves the signed-out buttons
   exactly as they are; nothing here gates the free Ask flow. */
(function () {
  "use strict";
  if (typeof document === "undefined" || typeof fetch === "undefined") return;
  var SERVICES_URL = "https://fate-daily-services.fatedailyapp.workers.dev";
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  /* Guest arrivals (item 15, Perplexity via Dot's checklist,
   * Dec 31, 2026, 22:13 CST): a visitor who came in through the
   * guest door (the fd_guest cookie is set) already declined the
   * account once — the hero does not greet them with the big
   * Log in / Create account buttons again. For guest arrivals
   * ONLY, the hero account spot starts with "What is this
   * about?" leading into the Empire overview. Direct arrivals
   * keep the ruled login-first surface untouched, and a signed-in
   * member's swap (showMember) outranks this one. */
  function hasGuestCookie() {
    try {
      var parts = String(document.cookie || "").split(";");
      for (var i = 0; i < parts.length; i++) {
        var eq = parts[i].indexOf("=");
        if (eq < 0) continue;
        if (parts[i].slice(0, eq).replace(/^\s+|\s+$/g, "") === "fd_guest" &&
            parts[i].slice(eq + 1).replace(/^\s+|\s+$/g, "") === "1") return true;
      }
    } catch (e) { /* unreadable cookie — not a guest arrival */ }
    return false;
  }
  function showGuest() {
    var hero = document.getElementById("hero-account");
    if (!hero) return;
    hero.innerHTML = '<a class="btn btn-gold" href="#empire">What is this about?</a>' +
      '<p class="hero-account-note">Choose a topic. Then pick your sign or draw a tarot card.</p>';
  }
  function onSession(sess) {
    if (sess && sess.signedIn && sess.member) { showMember(sess); return; }
    if (hasGuestCookie()) showGuest();
  }
  function showMember(sess) {
    if (!sess || !sess.signedIn || !sess.member) return;
    var handle = sess.member.handle || "";
    var bar = document.getElementById("topbar-account");
    if (bar) {
      bar.innerHTML = '<a href="account.html">Account' +
        (handle ? " · " + esc(handle) : "") + "</a>";
    }
    var hero = document.getElementById("hero-account");
    if (hero) {
      /* A signed-in member's primary action is the Ask, not the
       * account door (Perplexity's phone test, Jan 1, 2027: a
       * member still met guest wording — "Free. No account." —
       * and the hero's biggest button was Account). The gold
       * button takes them to the question; their account rides
       * second, as the ghost. */
      hero.innerHTML = '<a class="btn btn-gold" href="#verdict">Ask a question</a>' +
        '<a class="btn btn-ghost" href="account.html">Account' +
        (handle ? " · " + esc(handle) : "") + "</a>" +
        '<p class="hero-account-note">Signed in' +
        (handle ? " as " + esc(handle) : "") +
        " — the Ask is free, and your profile fills your charts.</p>";
    }
  }
  function probe() {
    var base = Promise.resolve(SERVICES_URL);
    try {
      if (/(^|\.)fatedaily\.app$/.test(location.hostname)) {
        base = fetch("/api/account/auth/status", { method: "GET" })
          .then(function (r) {
            var ct = r.headers.get("content-type") || "";
            return (r.status !== 404 && ct.indexOf("application/json") >= 0)
              ? "/api" : SERVICES_URL;
          })
          .catch(function () { return SERVICES_URL; });
      }
    } catch (e) { base = Promise.resolve(SERVICES_URL); }
    return base.then(function (b) {
      return fetch(b + "/account/auth/status", { credentials: "include" });
    }).then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (d) {
        return d && d.signed_in && d.member
          ? { signedIn: true, member: d.member } : { signedIn: false };
      })
      .catch(function () { return { signedIn: false }; });
  }
  function run() {
    if (typeof window !== "undefined" && window.FateSession &&
        typeof window.FateSession.onReady === "function") {
      window.FateSession.onReady(onSession);
    } else {
      probe().then(onSession).catch(function () {});
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
  else run();
})();
