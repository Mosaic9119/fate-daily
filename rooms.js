// Track the visible section as well as clicks. A hash alone misses keyboard
// tab changes, manual scrolling and the two rooms sharing the Chart tab.
(function () {
  const rooms = {
    reading: "oracle", chart: "observatory", tarot: "arcana",
    school: "university", daily: "observatory"
  };
  const editions = document.getElementById("editions");
  const compare = document.getElementById("compare");
  const zodiac = document.getElementById("zodiac");
  const portrait = matchMedia("(orientation: portrait)");
  const header = document.querySelector("header");
  function update() {
    const line = innerHeight * 0.48;
    if (portrait.matches) {
      const tabs = document.querySelector(".site-tabs");
      const top = Math.max(0, (tabs || header).getBoundingClientRect().bottom);
      const style = document.body.style;
      style.setProperty("--art-top", top + "px");
      style.setProperty("--art-height", "max(var(--entrance), calc(min(38svh, 320px) - " + top + "px))");
    }
    const reached = el => el && el.getBoundingClientRect().top <= line;
    const tab = document.querySelector('.site-tabs [aria-selected="true"]');
    let room = tab && rooms[tab.dataset.tab];
    if (room === "observatory" && tab.dataset.tab === "chart" &&
        reached(compare) && !reached(zodiac)) room = "synastry";
    if (editions) room = reached(editions) ? "editions" : "archives";
    if (room && document.body.dataset.room !== room) document.body.dataset.room = room;
  }
  let frame;
  function schedule() {
    if (!frame) frame = requestAnimationFrame(() => { frame = null; update(); });
  }
  for (const event of ["scroll", "resize", "pageshow", "hashchange", "load"])
    window.addEventListener(event, schedule, {passive: true});
  document.addEventListener("DOMContentLoaded", () => {
    const bar = document.querySelector(".site-tabs");
    if (window.ResizeObserver) {
      const observer = new ResizeObserver(schedule);
      observer.observe(header);
      if (bar) observer.observe(bar);
    }
    if (bar) new MutationObserver(schedule).observe(bar, {
      subtree: true, attributeFilter: ["aria-selected"]
    });
    schedule();
  });
})();
