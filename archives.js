/*
 * archives.js — the Fate Daily Archives: a real, readable primary-source
 * library. Every work marked "included" is reproduced ENTIRE, from a
 * public-domain edition, in archives-data-<id>.js, loaded on demand.
 * Works whose text cannot lawfully be reproduced entire are catalogued
 * with the exact reason — no fabricated text, no invented translation,
 * and no promise language. (Standing rule, 2026-12-28: no teasers —
 * finish what is listed, or state plainly why it is not here.)
 */
(function (global) {
  "use strict";

  var WORKS = [
    {
      id: "tetrabiblos",
      title: "Tetrabiblos",
      author: "Claudius Ptolemy",
      span: "Books I–IV, complete, with the translator's preface, notes and appendix (Almagest extracts and the Centiloquy)",
      edition: "New edition, W. Foulsham & Co., London, 1900, of Ashmand's translation",
      translator: "J. M. Ashmand (1822), from the Greek paraphrase of Proclus",
      date: "Original work 2nd century CE; translation 1822",
      provenance: "Project Gutenberg eBook #70850, produced from Internet Archive images by the Online Distributed Proofreading Team",
      rights: "Public domain in the USA",
      source: "Project Gutenberg eBook #70850 (public domain in the USA)",
      dataFile: "archives-data-tetrabiblos.js",
      status: "included"
    },
    {
      id: "christian-astrology",
      title: "Christian Astrology",
      author: "William Lilly",
      span: "The three books complete, London, 1647",
      edition: "First edition, London, 1647 (printed by Tho. Brudenell for John Partridge and Humphrey Blunden)",
      translator: "None — original English",
      date: "1647",
      provenance: "Internet Archive item christian-astrology-1647, “1647 Edition, White Page Edition”, OCR of the printed page",
      rights: "Public domain",
      source: "Internet Archive item christian-astrology-1647, “1647 Edition, White Page Edition” (public domain)",
      dataFile: "archives-data-lilly.js",
      status: "included",
      note: "This is a machine transcription of a 1647 book: the long s, period spelling and occasional OCR errors are the edition's own. Page numbers from the printed index are preserved in the text."
    },
    {
      id: "anthology",
      title: "Anthology",
      author: "Vettius Valens",
      span: "Books I–IX",
      edition: "Greek text: Wilhelm Kroll's edition, Berlin: Weidmann, 1908 (public domain) — our own translation is under way in Fate Daily Editions",
      translator: "No public-domain English translation; Fate Daily Editions translation begun (see below)",
      date: "Original work c. 150–175 CE; Kroll edition 1908",
      provenance: "Kroll edition digitised at Perseus Scaife (urn:cts:greekLit:tlg1764.tlg001.1st1K-grc1) and the Internet Archive",
      rights: "Greek edition public domain; Riley's English translation under copyright — not reproduced",
      status: "not-included",
      reason: "Not yet in the library. No public-domain English translation of the Anthology exists to reproduce: the standard modern English translation (Mark Riley, 2010) is the translator's copyrighted work, published for private study. The Greek text (Kroll's 1908 edition) is public domain, but a verified readable edition of it has not been prepared. Rather than invent or excerpt a translation, the library lists the work and the reason."
    },
    {
      id: "carmen-astrologicum",
      title: "Carmen Astrologicum",
      author: "Dorotheus of Sidon",
      span: "Books I–V",
      edition: "Survives via the Arabic tradition; the standard edition/translation is David Pingree's (Teubner, 1976)",
      translator: "David Pingree (1976) — under copyright; no public-domain English translation",
      date: "Original work 1st century CE; Pingree edition 1976",
      provenance: "Pingree's edition is the scholarly standard and is not ours to reproduce",
      rights: "Under copyright — not reproduced; see Fate Daily Editions for the original-language position",
      status: "not-included",
      reason: "Not yet in the library. The Carmen survives through the Arabic tradition; the only complete English translation is David Pingree's (1976), which is under copyright. No public-domain English translation exists to reproduce entire, and the library does not fabricate one."
    }
  ];

  var HEADING = /^(BOOK\b.{0,60}|CHAPTER [IVXLC]+\.?|CHAP\. [IVXLC]+\.?)$/;

  /* Split a work's full text into navigable sections at its own
   * book/chapter heading lines. Front matter before the first heading
   * is kept as its own section — nothing is dropped. */
  function splitSections(text) {
    var lines = String(text || "").split("\n");
    var sections = [];
    var current = { heading: "Front matter", body: [] };
    lines.forEach(function (line) {
      var t = line.trim();
      if (t && t.length <= 70 && HEADING.test(t) && current.body.join("").trim().length > 0) {
        sections.push(current);
        current = { heading: t, body: [] };
      } else {
        current.body.push(line);
      }
    });
    sections.push(current);
    return sections.map(function (s) {
      return { heading: s.heading, text: s.body.join("\n").trim() };
    }).filter(function (s) { return s.text.length > 0; });
  }

  function workById(id) {
    for (var i = 0; i < WORKS.length; i++) if (WORKS[i].id === id) return WORKS[i];
    return null;
  }

  var api = { WORKS: WORKS, splitSections: splitSections, workById: workById };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.FateArchives = api;

  /* ---------------- browser UI (archives.html) ---------------- */
  function init() {
    var listEl = document.getElementById("archives-list");
    var readerEl = document.getElementById("archives-reader");
    if (!listEl || !readerEl) return;
    function esc(s) {
      return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
      });
    }
    listEl.innerHTML = WORKS.map(function (w) {
      var action = w.status === "included"
        ? '<button type="button" data-read="' + w.id + '">Read the full text</button>'
        : '<p class="archive-reason">' + esc(w.reason) + "</p>";
      return '<article class="archive-work"><h3>' + esc(w.title) + "</h3>" +
        '<p class="muted">' + esc(w.author) + " · " + esc(w.span) + "</p>" +
        (w.edition ? '<p class="muted">Edition: ' + esc(w.edition) + "</p>" : "") +
        (w.translator ? '<p class="muted">Translator: ' + esc(w.translator) + "</p>" : "") +
        (w.date ? '<p class="muted">Date: ' + esc(w.date) + "</p>" : "") +
        (w.provenance ? '<p class="muted">Provenance: ' + esc(w.provenance) + "</p>" : "") +
        (w.rights ? '<p class="muted">Rights: ' + esc(w.rights) + "</p>" : "") +
        action + "</article>";
    }).join("");

    function openWork(id) {
      var w = workById(id);
      if (!w || w.status !== "included") return;
      readerEl.innerHTML = '<p class="muted">Loading ' + esc(w.title) + "…</p>";
      readerEl.scrollIntoView({ behavior: "smooth" });
      var render = function () {
        var text = (global.ARCHIVE_TEXTS || {})[id];
        if (!text) { readerEl.innerHTML = '<p class="muted">The text file did not load. Check your connection and try again.</p>'; return; }
        var sections = splitSections(text);
        var toc = sections.map(function (s, i) {
          return '<li><a href="#archive-sec-' + i + '">' + esc(s.heading) + "</a></li>";
        }).join("");
        readerEl.innerHTML = "<h3>" + esc(w.title) + " — " + esc(w.author) + "</h3>" +
          (w.note ? '<p class="muted">' + esc(w.note) + "</p>" : "") +
          '<form class="archive-search"><label>Search this work <input type="search" id="archive-q" placeholder="e.g. profection, Moon, dignity"></label> ' +
          '<button type="submit">Search</button></form><div id="archive-hits"></div>' +
          '<nav class="archive-toc"><ol>' + toc + "</ol></nav>" +
          sections.map(function (s, i) {
            return '<section class="archive-section" id="archive-sec-' + i + '"><h4>' + esc(s.heading) + "</h4><pre>" + esc(s.text) + "</pre></section>";
          }).join("");
        var form = readerEl.querySelector(".archive-search");
        form.addEventListener("submit", function (ev) {
          ev.preventDefault();
          var q = document.getElementById("archive-q").value.trim().toLowerCase();
          var hitsEl = document.getElementById("archive-hits");
          if (!q) { hitsEl.innerHTML = ""; return; }
          var hits = [];
          sections.forEach(function (s, i) {
            var at = s.text.toLowerCase().indexOf(q);
            if (at >= 0) {
              var snippet = s.text.slice(Math.max(0, at - 80), at + q.length + 80).replace(/\s+/g, " ");
              hits.push('<li><a href="#archive-sec-' + i + '">' + esc(s.heading) + "</a> — …" + esc(snippet) + "…</li>");
            }
          });
          hitsEl.innerHTML = hits.length
            ? '<p class="muted">' + hits.length + " chapter" + (hits.length > 1 ? "s" : "") + ' mention “' + esc(q) + '”:</p><ul>' + hits.slice(0, 40).join("") + "</ul>"
            : '<p class="muted">No chapter mentions “' + esc(q) + '” in this work.</p>';
        });
        /* Deep link: archives.html#<workId>@<heading fragment> lands on
         * the exact chapter (used by University lessons and Council
         * citations). */
        var frag = (location.hash || "").split("@")[1];
        if (frag) {
          var want = decodeURIComponent(frag).toLowerCase();
          for (var i = 0; i < sections.length; i++) {
            if (sections[i].heading.toLowerCase().indexOf(want) >= 0) {
              var target = document.getElementById("archive-sec-" + i);
              if (target) target.scrollIntoView();
              break;
            }
          }
        }
      };
      if ((global.ARCHIVE_TEXTS || {})[id]) { render(); return; }
      var script = document.createElement("script");
      script.src = w.dataFile;
      script.onload = render;
      script.onerror = render;
      document.head.appendChild(script);
    }

    listEl.addEventListener("click", function (ev) {
      var btn = ev.target.closest ? ev.target.closest("[data-read]") : null;
      if (btn) openWork(btn.getAttribute("data-read"));
    });

    /* Deep link: archives.html#<workId> opens the work directly. */
    var initial = (location.hash || "").replace(/^#/, "").split("@")[0];
    if (initial && workById(initial) && workById(initial).status === "included") openWork(initial);
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  }
})(typeof window !== "undefined" ? window : globalThis);
