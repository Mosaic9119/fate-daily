/* Fate Daily unified bottom menu for the standalone pages (Dec 29
   redesign): the same one menu as the home tabs — Ask / Today / Chart /
   Tarot / More — fixed at the bottom of the screen, each label with the
   small gold line icon from Perplexity's approved mockup.
   The four tabs link back to the home tab views; More opens the five
   Empire rooms and the account door (Your readings) upward above the
   bar. Plain toggle — no storage. */
(function () {
  "use strict";
  if (document.querySelector(".bottom-nav")) return;
  var page = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  var MORE_PAGES = ["school.html", "archives.html", "shop.html", "journal.html", "circle.html", "account.html"];
  var ACTIVE = {
    "reading.html": "ask",
    "deck.html": "tarot"
  };
  var active = ACTIVE[page] || (MORE_PAGES.indexOf(page) !== -1 ? "more" : "");

  var rooms = [
    ["school.html", "School"],
    ["archives.html", "Archives"],
    ["shop.html", "Emporium"],
    ["journal.html", "Book of Fate"],
    ["circle.html", "Inner Circle"],
    ["account.html", "Your readings"]
  ];
  var tabs = [
    ["ask", "Ask", "index.html#verdict"],
    ["today", "Today", "index.html#daily"],
    ["chart", "Chart", "index.html#chart"],
    ["tarot", "Tarot", "index.html#free"]
  ];
  /* Same icon set as tabs.js (Perplexity's mockup): bubble, sun, wheel,
     fanned cards, three lines. */
  var ICONS = {
    ask: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
    today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.4"/><path d="M12 3v6.6M12 14.4V21M4.2 7.5l5.7 3.3M14.1 13.2l5.7 3.3M19.8 7.5l-5.7 3.3M9.9 13.2l-5.7 3.3"/></svg>',
    tarot: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="8.2" y="3.5" width="7.6" height="13" rx="1.4"/><rect x="8.2" y="3.5" width="7.6" height="13" rx="1.4" transform="rotate(-16 12 12)"/><rect x="8.2" y="3.5" width="7.6" height="13" rx="1.4" transform="rotate(16 12 12)"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>'
  };
  function itemInner(id, label) {
    return '<span class="nav-ico" aria-hidden="true">' + ICONS[id] + '</span><span class="nav-label">' + label + "</span>";
  }
  var bar = document.createElement("nav");
  bar.className = "bottom-nav";
  bar.setAttribute("aria-label", "Fate Daily");
  bar.innerHTML =
    tabs.map(function (t) {
      return '<a class="bottom-nav-item" href="' + t[2] + '"' +
        (active === t[0] ? ' aria-current="page"' : "") + ">" + itemInner(t[0], t[1]) + "</a>";
    }).join("") +
    '<div class="bottom-nav-more">' +
      '<button type="button" class="bottom-nav-item more-btn" aria-haspopup="true" aria-expanded="false"' +
        (active === "more" ? ' aria-current="page"' : "") + ">" + itemInner("more", "More") + "</button>" +
      '<div class="more-pop" hidden>' +
        rooms.map(function (r) {
          return '<a href="' + r[0] + '"' + (page === r[0] ? ' aria-current="page"' : "") + ">" + r[1] + "</a>";
        }).join("") +
      "</div>" +
    "</div>";
  document.body.appendChild(bar);

  var btn = bar.querySelector(".more-btn");
  var pop = bar.querySelector(".more-pop");
  function setOpen(open) {
    pop.hidden = !open;
    btn.setAttribute("aria-expanded", open ? "true" : "false");
  }
  btn.addEventListener("click", function () { setOpen(pop.hidden); });
  document.addEventListener("click", function (ev) {
    if (!pop.hidden && !(ev.target.closest && ev.target.closest(".bottom-nav-more"))) setOpen(false);
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") setOpen(false);
  });
})();
