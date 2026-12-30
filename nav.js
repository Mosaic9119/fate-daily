/* Fate Daily unified bottom menu for the standalone pages (Dec 29
   redesign): the same one menu as the home tabs — Ask / Today / Chart /
   Tarot / More — fixed at the bottom of the screen, text labels only.
   The four tabs link back to the home tab views; More opens the five
   Empire rooms upward above the bar. Plain toggle — no storage. */
(function () {
  "use strict";
  if (document.querySelector(".bottom-nav")) return;
  var page = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  var MORE_PAGES = ["school.html", "archives.html", "shop.html", "journal.html", "circle.html"];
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
    ["circle.html", "Inner Circle"]
  ];
  var tabs = [
    ["ask", "Ask", "index.html#verdict"],
    ["today", "Today", "index.html#daily"],
    ["chart", "Chart", "index.html#chart"],
    ["tarot", "Tarot", "index.html#free"]
  ];
  var bar = document.createElement("nav");
  bar.className = "bottom-nav";
  bar.setAttribute("aria-label", "Fate Daily");
  bar.innerHTML =
    tabs.map(function (t) {
      return '<a class="bottom-nav-item" href="' + t[2] + '"' +
        (active === t[0] ? ' aria-current="page"' : "") + ">" + t[1] + "</a>";
    }).join("") +
    '<div class="bottom-nav-more">' +
      '<button type="button" class="bottom-nav-item more-btn" aria-haspopup="true" aria-expanded="false"' +
        (active === "more" ? ' aria-current="page"' : "") + ">More</button>" +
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
