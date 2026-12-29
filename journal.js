/*
 * journal.js — the Book of Fate: the visitor's own readings journal.
 * Entries live ONLY on this device (localStorage), consistent with the
 * site's privacy stance: no account, no server copy. A Council reading
 * is snapshotted from reading.html at the moment it is rendered after
 * payment verification — the journal stores what the reader already
 * received; it never regenerates paid content. Readers can also keep
 * free-form entries and their own notes on every entry.
 */
(function (global) {
  "use strict";

  var KEY = "fate-daily:journal:v1";

  function createStore(storage) {
    function readAll() {
      try {
        var raw = storage.getItem(KEY);
        var parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
      } catch (e) { return []; }
    }
    function writeAll(entries) { storage.setItem(KEY, JSON.stringify(entries)); }
    return {
      list: function () { return readAll().slice().sort(function (a, b) { return a.at < b.at ? 1 : -1; }); },
      get: function (id) {
        var all = readAll();
        for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
        return null;
      },
      add: function (entry) {
        var all = readAll();
        all.push(entry);
        writeAll(all);
        return entry;
      },
      update: function (id, patch) {
        var all = readAll();
        for (var i = 0; i < all.length; i++) {
          if (all[i].id === id) {
            Object.keys(patch || {}).forEach(function (k) { all[i][k] = patch[k]; });
            writeAll(all);
            return all[i];
          }
        }
        return null;
      },
      remove: function (id) {
        var all = readAll().filter(function (e) { return e.id !== id; });
        writeAll(all);
        return all.length;
      },
      count: function () { return readAll().length; }
    };
  }

  function makeId(at) {
    return "j" + Date.parse(at || new Date().toISOString()).toString(36) + Math.floor(Math.random() * 1e6).toString(36);
  }

  /* Snapshot a rendered Council reading (the object paid.js buildReading
   * returns) as a journal entry. Plain-text body: the same words the
   * reader saw, kept in order. */
  function entryFromReading(reading, at) {
    at = at || new Date().toISOString();
    var lines = [];
    var title = "Council of Masters reading — " + (reading.sign ? cap(reading.sign) : "your chart");
    if (reading.question) lines.push("Question: " + reading.question);
    if (reading.person) lines.push("For: " + reading.person);
    lines.push("");
    (reading.masters || []).forEach(function (m) {
      lines.push(m.name + " (" + m.work + (m.source ? "; " + m.source : "") + ")");
      lines.push(m.reading);
      lines.push("");
    });
    if (reading.tarot) {
      lines.push("Tarot — " + reading.tarot.card + (reading.tarot.reversed ? " (reversed)" : ""));
      (reading.tarot.masters || []).forEach(function (m) {
        lines.push(m.name + " (" + m.work + ")");
        lines.push(m.reading);
        lines.push("");
      });
    }
    return {
      id: makeId(at), at: at, kind: "council",
      title: title,
      summary: (reading.masters || []).length + " astrologers" +
        (reading.tarot ? " · " + reading.tarot.card : "") +
        (reading.placeMissing ? " · angles withheld (no birthplace saved)" : ""),
      body: lines.join("\n").trim(),
      note: ""
    };
  }

  function manualEntry(title, body, at) {
    at = at || new Date().toISOString();
    return {
      id: makeId(at), at: at, kind: "note",
      title: String(title || "Untitled entry").slice(0, 120),
      summary: String(body || "").slice(0, 140),
      body: String(body || ""), note: ""
    };
  }

  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

  /* Export the whole journal as JSON (re-importable data) or as plain
   * text (readable anywhere). The journal is the reader's property:
   * leaving with it must always be one tap. */
  function exportEntries(entries, format) {
    entries = entries || [];
    if (format === "text") {
      return entries.map(function (e) {
        return "=== " + e.title + " ===\n" + e.at + " · " + e.kind + "\n\n" + e.body +
          (e.note ? "\n\nNotes: " + e.note : "");
      }).join("\n\n");
    }
    return JSON.stringify({ book: "Book of Fate", exportedAt: new Date().toISOString(), entries: entries }, null, 2);
  }

  var api = { KEY: KEY, createStore: createStore, entryFromReading: entryFromReading, manualEntry: manualEntry, exportEntries: exportEntries };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.FateJournal = api;

  /* Default on-device store + the reading.html save hook. paid.js calls
   * FateJournal.saveReading(reading) from its save button; the entry is
   * a snapshot of the reading that page rendered after verification. */
  if (typeof window !== "undefined" && window.localStorage) {
    var store = createStore(window.localStorage);
    api.store = store;
    api.saveReading = function (reading) { return store.add(entryFromReading(reading)); };
  }

  /* ---------------- browser UI (journal.html) ---------------- */
  function init() {
    var listEl = document.getElementById("journal-list");
    var viewEl = document.getElementById("journal-view");
    var form = document.getElementById("journal-add");
    if (!listEl || !api.store) return;
    function esc(s) {
      return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
      });
    }
    function renderList() {
      var entries = api.store.list();
      if (!entries.length) {
        listEl.innerHTML = '<p class="muted">No entries yet. Save a Council reading from its page after it renders, or write your first entry below. Everything stays on this device.</p>';
        return;
      }
      listEl.innerHTML = entries.map(function (e) {
        return '<article class="journal-entry"><button type="button" data-open="' + e.id + '">' +
          "<b>" + esc(e.title) + "</b><br><span class=\"muted\">" +
          esc(new Date(e.at).toLocaleString()) + " · " + esc(e.kind) + "</span><br>" +
          esc(e.summary) + "</button></article>";
      }).join("");
    }
    function openEntry(id) {
      var e = api.store.get(id);
      if (!e || !viewEl) return;
      viewEl.innerHTML = "<h3>" + esc(e.title) + "</h3>" +
        '<p class="muted">' + esc(new Date(e.at).toLocaleString()) + "</p>" +
        "<pre>" + esc(e.body) + "</pre>" +
        '<label>Your notes<textarea id="journal-note" rows="4">' + esc(e.note || "") + "</textarea></label>" +
        '<p><button type="button" id="journal-note-save">Save notes</button> ' +
        '<button type="button" id="journal-delete">Delete this entry</button></p>';
      viewEl.scrollIntoView({ behavior: "smooth" });
      document.getElementById("journal-note-save").addEventListener("click", function () {
        api.store.update(id, { note: document.getElementById("journal-note").value });
        renderList();
      });
      document.getElementById("journal-delete").addEventListener("click", function () {
        api.store.remove(id);
        viewEl.innerHTML = "";
        renderList();
      });
    }
    listEl.addEventListener("click", function (ev) {
      var btn = ev.target.closest ? ev.target.closest("[data-open]") : null;
      if (btn) openEntry(btn.getAttribute("data-open"));
    });
    var exportBtn = document.getElementById("journal-export");
    if (exportBtn) exportBtn.addEventListener("click", function () {
      var blob = new Blob([exportEntries(api.store.list(), "json")], { type: "application/json" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "book-of-fate.json";
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    });
    var exportTxtBtn = document.getElementById("journal-export-text");
    if (exportTxtBtn) exportTxtBtn.addEventListener("click", function () {
      var blob = new Blob([exportEntries(api.store.list(), "text")], { type: "text/plain" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "book-of-fate.txt";
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    });
    if (form) form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var title = document.getElementById("journal-title").value;
      var body = document.getElementById("journal-body").value;
      api.store.add(manualEntry(title, body));
      form.reset();
      renderList();
    });
    renderList();
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  }
})(typeof window !== "undefined" ? window : globalThis);
