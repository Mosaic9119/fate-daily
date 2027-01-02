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

  /* The deploy stamp for the on-demand data files: dataFile stays a
   * bare filename (the catalog is data, and archives.test.js reads
   * the files by that name), and the loader appends this stamp so a
   * browser cannot serve a stale cached copy after a deploy.
   * scripts/stamp-version.js owns the value — do not hand-edit. */
  var DATA_STAMP = "?v=202701020509";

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
    /* ---- repaired tables ----
     * Tables whose extraction collapsed into running text have been
     * verified against their source mathematics (see the repair ledger
     * in posts/DAILY-LOG.md, 2026-12-30) and are stored in the text as
     * [[TABLE]] blocks: caption:/head: lines, then one row per line,
     * cells separated by |. Rendered here as real tables. */
    function tableBlockHtml(inner) {
      var caption = "", head = [], rows = [];
      inner.split("\n").forEach(function (line) {
        var t = line.trim();
        if (!t) return;
        if (t.indexOf("caption: ") === 0) caption = t.slice(9);
        else if (t.indexOf("head: ") === 0) head = t.slice(6).split("|").map(function (x) { return x.trim(); });
        else rows.push(t.split("|").map(function (x) { return x.trim(); }));
      });
      var html = '<div class="archive-table-wrap"><table class="archive-table">';
      if (caption) html += "<caption>" + esc(caption) + "</caption>";
      if (head.length) html += "<thead><tr>" + head.map(function (h) { return "<th>" + esc(h) + "</th>"; }).join("") + "</tr></thead>";
      html += "<tbody>" + rows.map(function (r) {
        return "<tr>" + r.map(function (c, j) {
          return j === 0 ? '<th scope="row">' + esc(c) + "</th>" : "<td>" + esc(c) + "</td>";
        }).join("") + "</tr>";
      }).join("") + "</tbody></table></div>";
      return html;
    }

    /* ---- prose reflow (display only) ----
     * The source texts are hard-wrapped at the printed page's line
     * length, so the raw text renders as ragged fragments. For display,
     * wrapped lines are joined into flowing paragraphs. Search and
     * section-splitting keep the raw text untouched. Deliberately NOT
     * joined: title-page stacks and other short-line blocks, chapter
     * headings, data-dense lines (worked examples, direction lists,
     * the unrepaired speculum), list items, and index entries (kept
     * line-per-entry). Scan furniture (the "Compliments of
     * www.worldastrology.net" watermark and its page numbers, and
     * Gutenberg [Pg n] markers) is dropped for display; a sentence
     * split across a page break is rejoined when it plainly continues
     * (previous line ends without terminal punctuation and the next
     * begins with a small letter). End-of-line hyphens: dropped when
     * the next line starts with a small letter (a split word), kept
     * when it starts with a capital (a split compound). */
    function isFurnitureLine(t) {
      return /^Compliments of( \| | )?www\.worldastrology\.net$/.test(t) ||
        /^Compliments of$/.test(t) ||
        /^www\. ?worldastrology\.net$/.test(t) ||
        /^\[(Pg )?\d+\]$/.test(t);
    }
    function numericTokens(t) { return (t.match(/\d+/g) || []).length; }
    function isDataLine(t) { return numericTokens(t) >= 4 && t.length < 80; }
    function isIndexLine(t) { return /,/.test(t) && /\d{1,3}\.?$/.test(t) || /\.{4,}/.test(t); }
    function isShouty(t) {
      var letters = t.replace(/[^A-Za-z]/g, "");
      if (!letters || t.length > 64) return false;
      return letters.replace(/[^A-Z]/g, "").length / letters.length >= 0.7;
    }
    function joinable(prev, next) {
      return !/[.!?:;"\u201d']$/.test(prev) && /^[a-z]/.test(next);
    }
    function reflowHtml(text) {
      var raw = String(text).split("\n");
      var furniture = raw.map(function (ln) { return isFurnitureLine(ln.trim()); });
      /* A standalone page number belongs to the scan furniture when a
       * Compliments watermark line is near it — the scan sometimes
       * interleaves the number a few lines from the watermark, with a
       * line or two of text in between. Four-digit years are never
       * furniture. */
      raw.forEach(function (ln, i) {
        if (!/^\d{1,3}$/.test(ln.trim())) return;
        [-1, 1].forEach(function (dir) {
          var seen = 0;
          for (var k = i + dir; k >= 0 && k < raw.length && Math.abs(k - i) <= 12; k += dir) {
            if (furniture[k]) { if (/Compliments|worldastrology/.test(raw[k])) furniture[i] = true; break; }
            if (raw[k].trim()) { seen++; if (seen > 3) break; }
          }
        });
      });
      var items = [], gapFurniture = false;
      raw.forEach(function (ln, i) {
        if (furniture[i]) { gapFurniture = true; return; }
        var t = ln.replace(/\[Pg \d+\]\s?/g, "").trim();
        if (!t) { items.push({ blank: true, soft: gapFurniture }); gapFurniture = false; return; }
        items.push({ t: t, soft: gapFurniture });
        gapFurniture = false;
      });
      var blocks = [], cur = [];
      items.forEach(function (it) {
        if (it.blank) {
          if (it.soft) return;
          if (cur.length) { blocks.push(cur); cur = []; }
          return;
        }
        if (it.soft && cur.length && !joinable(cur[cur.length - 1], it.t)) { blocks.push(cur); cur = []; }
        cur.push(it.t);
      });
      if (cur.length) blocks.push(cur);
      function renderBlock(lines) {
        if (lines.length === 1) return "<p>" + esc(lines[0]) + "</p>";
        var dataCount = lines.filter(isDataLine).length;
        var indexCount = lines.filter(isIndexLine).length;
        var allShort = lines.every(function (l) { return l.length <= 46; });
        var preserve = (lines.length >= 3 && allShort) || dataCount * 2 >= lines.length || indexCount * 5 >= lines.length * 2;
        if (preserve) return "<p>" + lines.map(esc).join("<br>") + "</p>";
        var segs = [], seg = "";
        function flush() { if (seg) { segs.push(seg); seg = ""; } }
        lines.forEach(function (ln, idx) {
          if (idx === 0) { seg = ln; return; }
          var prev = lines[idx - 1];
          if (isShouty(ln) || isDataLine(ln) || /^(\d{1,2}[.)]|[A-Z]\.)\s/.test(ln)) { flush(); seg = ln; return; }
          if (/-\s*$/.test(prev) && /^[a-z]/.test(ln)) seg = seg.replace(/-\s*$/, "") + ln;
          else if (/[-\u2014]$/.test(prev)) seg += ln;
          else seg += " " + ln;
        });
        flush();
        return "<p>" + segs.map(esc).join("<br>") + "</p>";
      }
      return blocks.map(renderBlock).join("");
    }

    function sectionBodyHtml(text) {
      var parts = String(text).split(/\[\[TABLE\]\]([\s\S]*?)\[\[\/TABLE\]\]/g);
      return parts.map(function (p, i) {
        return i % 2 ? tableBlockHtml(p) : reflowHtml(p);
      }).join("");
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
            return '<section class="archive-section" id="archive-sec-' + i + '"><h4>' + esc(s.heading) + '</h4><div class="archive-flow">' + sectionBodyHtml(s.text) + "</div></section>";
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
      script.src = w.dataFile + DATA_STAMP;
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
