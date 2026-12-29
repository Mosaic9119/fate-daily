/* archives.test.js — the Archives library carries real, entire texts. */
"use strict";
const assert = require("assert");
const fs = require("fs");
const vm = require("vm");
const A = require("./archives.js");

const included = A.WORKS.filter((w) => w.status === "included");
const notIncluded = A.WORKS.filter((w) => w.status === "not-included");
assert.strictEqual(A.WORKS.length, 4, "the four listed works are catalogued");
assert.strictEqual(included.length, 2, "two works are sourced entire in this build");
assert.strictEqual(notIncluded.length, 2);
for (const w of notIncluded) {
  assert.ok(w.reason && w.reason.length > 80, w.id + " carries its exact sourcing reason");
  assert.ok(!/forthcoming|coming soon/i.test(w.reason), w.id + " uses no promise language");
}

/* Every included work's data file exists, loads, and holds a complete
 * text (not an excerpt): the length floors sit far below the real
 * editions but far above any teaser or sample. */
const texts = {};
global.window = global;
for (const w of included) {
  assert.ok(fs.existsSync(__dirname + "/" + w.dataFile), w.dataFile + " exists");
  global.ARCHIVE_TEXTS = undefined;
  vm.runInThisContext(fs.readFileSync(__dirname + "/" + w.dataFile, "utf8"));
  const text = global.ARCHIVE_TEXTS[w.id];
  texts[w.id] = text;
  assert.ok(typeof text === "string" && text.length > 400000, w.id + " is entire (" + (text || "").length + " chars)");
  const sections = A.splitSections(text);
  assert.ok(sections.length >= 10, w.id + " splits into navigable sections (" + sections.length + ")");
  const rejoined = sections.map((s) => s.text).join("\n").length;
  assert.ok(rejoined > text.length * 0.95, w.id + " sections keep essentially the whole text");
}

/* Tetrabiblos: all four books present. Lilly: complete through FINIS. */
for (const marker of ["BOOK THE FIRST", "BOOK THE SECOND", "BOOK THE THIRD", "BOOK THE FOURTH"]) {
  assert.ok(texts["tetrabiblos"].includes(marker), "Tetrabiblos contains " + marker);
}
assert.ok(texts["christian-astrology"].includes("FINIS"), "Christian Astrology runs to its printed end");
assert.ok(A.splitSections(texts["christian-astrology"]).length >= 50, "Lilly splits into many chapters");
assert.strictEqual(A.workById("anthology").status, "not-included");
assert.strictEqual(A.workById("nope"), null);
console.log("archives.test.js OK");

/* Metadata standard (work order D): every work carries author, title,
 * edition, translator, date, provenance, rights status. */
for (const w of A.WORKS) {
  for (const f of ["author", "title", "edition", "translator", "date", "provenance", "rights"]) {
    assert.ok(w[f] && String(w[f]).length > 2, w.id + " metadata: " + f);
  }
}
console.log("archives.test.js metadata OK");
