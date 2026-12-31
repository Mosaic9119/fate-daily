/* editions.test.js — Fate Daily Editions inventory + interlinear data. */
"use strict";
const assert = require("assert");
const E = require("./editions.js");

assert.ok(E.TRANSLATIONS.length >= 5, "title-by-title inventory present");
for (const t of E.TRANSLATIONS) {
  for (const field of ["work", "author", "language", "sourceEdition", "provenance", "rights", "status"]) {
    assert.ok(t[field] && String(t[field]).length > 3, t.id + " carries " + field);
  }
  const l = E.ledger(t);
  assert.strictEqual(l.chaptersDone, t.chaptersDone, t.id + " ledger matches");
  if (t.status === "begun") assert.ok(t.chapters.length >= 1, t.id + " begun means chapters exist");
  if (t.status === "not-started" || t.status === "blocked" || t.status === "excluded-by-rights") {
    assert.ok(t.blocker && t.blocker.length > 60, t.id + " names its specific blocker");
    assert.strictEqual(t.chapters.length, 0, t.id + " presents no translation it has not made");
  }
  for (const c of t.chapters) {
    const ids = new Set();
    for (const s of c.segments) {
      assert.ok(s.id && !ids.has(s.id), "stable unique segment id " + s.id);
      ids.add(s.id);
      assert.ok(s.source.length > 3 && s.english.length > 3, s.id + " has original + English");
      assert.ok(Array.isArray(s.flags), s.id + " flags array present");
    }
  }
}

/* The first foundational tarot work is translated entire: Gébelin's
 * own essay in five chapters. Chapter 1 (§§1–2) has had its second-
 * reader pass — marked reviewed, every earlier [?] flag resolved or
 * kept with its note. Chapter 2 joined it on the 2026-12-29 second-
 * reader pass (39 flags dispositioned), and chapter 3 the same day
 * (10 flags dispositioned, all resolved). Chapter 4 joined them on
 * the 2026-12-29 evening second-reader pass (19 flags dispositioned,
 * all resolved). Chapter 5 joined them on the 2026-12-29 late-night
 * second-reader pass (16 flags dispositioned: 13 resolved, 3 kept
 * with note — the Charles II widow, the duplicated Article VIII
 * numbering, and the garbled Rive passage at 11.12). With chapter 5,
 * the whole Gébelin essay has had its second-reader pass. */
const gebelin = E.TRANSLATIONS.find((t) => t.id === "gebelin-tarots");
assert.strictEqual(gebelin.chaptersDone, 5);
assert.strictEqual(gebelin.chaptersTotal, 5);
assert.strictEqual(gebelin.chapters.length, 5, "all five chapters present");
const ch1 = gebelin.chapters[0];
assert.ok(ch1.segments.length >= 10, "chapter 1 segments: " + ch1.segments.length);
assert.ok(ch1.segments.some((s) => s.source.includes("JEU DES TAROTS")), "the famous sentence is in the original");
assert.ok(ch1.segments.some((s) => s.english.includes("GAME OF TAROTS")), "and in the English");
assert.strictEqual(ch1.reviewed, true, "chapter 1 carries its second-reader mark");
assert.ok(!ch1.segments.some((s) => s.flags.join(" ").includes("[?]")), "chapter 1 [?] flags are all dispositioned by the second reader");
assert.ok(ch1.segments.some((s) => s.flags.join(" ").includes("Second reader")), "the dispositions are recorded in the flags");
const ch2 = gebelin.chapters[1];
assert.strictEqual(ch2.reviewed, true, "chapter 2 carries its second-reader mark");
assert.ok(!ch2.segments.some((s) => s.flags.join(" ").includes("[?]")), "chapter 2 [?] flags are all dispositioned by the second reader");
assert.ok(ch2.segments.some((s) => s.flags.join(" ").includes("Second reader")), "chapter 2 dispositions are recorded in the flags");
const ch3 = gebelin.chapters[2];
assert.strictEqual(ch3.reviewed, true, "chapter 3 carries its second-reader mark");
assert.ok(!ch3.segments.some((s) => s.flags.join(" ").includes("[?]")), "chapter 3 [?] flags are all dispositioned by the second reader");
assert.ok(ch3.segments.some((s) => s.flags.join(" ").includes("Second reader")), "chapter 3 dispositions are recorded in the flags");
const ch4 = gebelin.chapters[3];
assert.strictEqual(ch4.reviewed, true, "chapter 4 carries its second-reader mark");
assert.ok(!ch4.segments.some((s) => s.flags.join(" ").includes("[?]")), "chapter 4 [?] flags are all dispositioned by the second reader");
assert.ok(ch4.segments.some((s) => s.flags.join(" ").includes("Second reader")), "chapter 4 dispositions are recorded in the flags");
const ch5 = gebelin.chapters[4];
assert.strictEqual(ch5.reviewed, true, "chapter 5 carries its second-reader mark");
assert.ok(ch5.segments.length >= 20, "chapter 5 is a full chapter: " + ch5.segments.length + " segments");
assert.ok(!ch5.segments.some((s) => s.flags.join(" ").includes("[?]")), "chapter 5 [?] flags are all dispositioned by the second reader");
assert.ok(ch5.segments.some((s) => s.flags.join(" ").includes("Second reader: kept")), "chapter 5 kept-with-note dispositions are recorded in the flags");
assert.ok(E.LABEL.includes("AI-assisted"), "translations are labelled AI-assisted");
assert.ok(E.GLOSSARY.length >= 5, "terminology glossary present");

/* Segment integrity across every translated chapter of every work:
 * a segment exists only with both its original and its English —
 * there is no placeholder segment state. */
for (const t of E.TRANSLATIONS) {
  for (const c of t.chapters) {
    for (const s of c.segments) {
      assert.ok(s.source.trim().length > 3 && s.english.trim().length > 3, s.id + " carries source + English");
    }
  }
}

/* Valens Scaife-route wiring: the CTS passage builder and the TEI
 * parser are real and tested on a fixture. The Scaife fetch itself
 * remains blocked in this environment (HTTP 403, 2026-12-28) and is
 * not retried; the text was in fact retrieved through the
 * First1KGreek GitHub route (see the entry's provenance). */
const FV = require("./scripts/fetch-valens.js");
assert.strictEqual(FV.buildPassageUrn("1.1.1-1.1.5"), "urn:cts:greekLit:tlg1764.tlg001.1st1K-grc1:1.1.1-1.1.5");
assert.throws(() => FV.buildPassageUrn("1.1;DROP"), /bad passage range/);
const fixture = '<TEI xmlns="http://www.tei-c.org/ns/1.0"><text><body><div type="edition"><p>Ἡ μὲν οὖν <hi rend="italic">πρᾶξις</hi> τοῦ παντὸς λόγου.</p></div></body></text></TEI>';
assert.ok(FV.parseTeiPassage(fixture).includes("πρᾶξις"), "TEI parser extracts the Greek text");
assert.throws(() => FV.parseTeiPassage("<html>nope</html>"), /not a TEI response/);

/* Valens Book 1 ch. 1 second-reader pass 2026-12-30: all 55 segments checked against the Greek as transcribed; 13 earlier [?] flags dispositioned (4 resolved, 9 kept with note). */
/* Valens: unblocked 2026-12-28 via the First1KGreek route (the
 * Scaife endpoint stays blocked and unretried). Book 1 chapter 1 is
 * translated entire as a draft; the ledger states the retrieved
 * file's true totals (9 books, 169 chapters) against the 1 chapter
 * translated, and both rights layers are recorded — Kroll 1908 is
 * public domain, Harvard's digital edition is CC BY-SA 4.0. */
const valens = E.TRANSLATIONS.find((t) => t.id === "valens-anthology");
assert.strictEqual(valens.status, "begun");
assert.ok(valens.sourceEdition.includes("Kroll"), "Kroll 1908 named as the source edition");
assert.ok(valens.provenance.includes("First1KGreek"), "the retrieval route is recorded");
assert.ok(valens.provenance.includes("CC BY-SA") || valens.rights.includes("CC BY-SA 4.0"), "the digital edition's license is recorded");
assert.ok(valens.rights.includes("public domain"), "Kroll's layer recorded as public domain");
assert.ok(valens.rights.includes("Attribution-ShareAlike"), "the share-alike condition is named, not hidden");
assert.strictEqual(valens.chaptersTotal, 169, "chapters total per the retrieved file");
assert.strictEqual(valens.chaptersDone, 1);
assert.strictEqual(valens.chapters.length, 1, "one chapter present");
const vch = valens.chapters[0];
assert.ok(vch.segments.length >= 50, "Valens ch.1 is entire: " + vch.segments.length + " segments");
assert.strictEqual(vch.reviewed, true, "Valens ch.1 carries its second-reader mark (2026-12-30 pass)");
assert.ok(vch.segments[0].source.includes("Περὶ τῆς τῶν ἀστέρων φύσεως"), "the chapter heading is the first segment");
assert.ok(vch.segments.some((s) => s.source.includes("παντεπόπτης Ἥλιος")), "the Sun portrait is in the Greek");
assert.ok(vch.segments.some((s) => s.english.includes("all-seeing Sun")), "and in the English");
let vq = 0;
for (const s of vch.segments) {
  assert.ok(/[Ͱ-Ͽἀ-῿]/.test(s.source), s.id + " source is Greek text");
  assert.ok(s.source.trim().length > 3 && s.english.trim().length > 3, s.id + " carries Greek + English");
  if (s.flags.join(" ").includes("[?]")) vq++;
}
assert.strictEqual(vq, 0, "Valens ch.1 [?] flags are all dispositioned by the second reader");
assert.ok(vch.segments.some((s) => s.flags.join(" ").includes("Second reader: resolved")), "Valens resolved dispositions are recorded in the flags");
assert.ok(vch.segments.some((s) => s.flags.join(" ").includes("Second reader: kept")), "Valens kept-with-note dispositions are recorded in the flags");
assert.ok(valens.blocker.includes("168"), "the remaining work is stated exactly");
/* Astra print proof, Kroll 1908 pp. 1-5 (2026-12-30): bounded primary-print corrections, distinct from the TEI second-reading. */
const vseg = Object.fromEntries(vch.segments.map((s) => [s.id, s]));
assert.ok(vseg["valens-anthology-1.1.11"].source.includes("διὰ τὸ τῆς γῆς"), "1.1.11: tau restored as printed");
assert.ok(vseg["valens-anthology-1.1.38"].source.includes("λευκή") && !vseg["valens-anthology-1.1.38"].source.includes("λευνή"), "1.1.38: leuke restored as printed");
assert.ok(vseg["valens-anthology-1.1.43"].source.includes("πολεμικῶν ἢ στρατηγικῶν"), "1.1.43: he restored as printed");
assert.ok(vseg["valens-anthology-1.1.43"].english.includes("military or generalship-related works"), "1.1.43: English carries the restored or");
assert.ok(vseg["valens-anthology-1.1.5"].source.includes("⟨μορφήν⟩"), "1.1.5: supplied morphen marked");
assert.ok(vseg["valens-anthology-1.1.43"].source.includes("⟨ἀπὸ⟩"), "1.1.43: supplied apo marked");
assert.ok(vseg["valens-anthology-1.1.54"].source.includes("†"), "1.1.54: printed dagger kept visible");
assert.ok(vseg["valens-anthology-1.1.3"].source.startsWith("**"), "1.1.3: printed lacuna marks kept visible");
assert.ok(vch.segments.some((s) => s.flags.join(" ").includes("Print proof")), "print-proof dispositions are recorded in the flags");
assert.ok(valens.blocker.includes("print proof"), "the blocker records the bounded print proof");
const pollack = E.TRANSLATIONS.find((t) => t.id === "pollack-78-degrees");
assert.strictEqual(pollack.status, "excluded-by-rights", "modern copyrighted work excluded by rule");
console.log("editions.test.js OK");
