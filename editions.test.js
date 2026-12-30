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
 * reader pass (39 flags dispositioned). Chapters 3–5 are drafts:
 * [?] flags stand where the consulted transcription was emended. */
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
for (const c of gebelin.chapters.slice(2)) {
  assert.ok(c.segments.length >= 20, c.id + " is a full chapter: " + c.segments.length + " segments");
  assert.ok(c.segments.some((s) => s.flags.join(" ").includes("[?]")), c.id + " flags its uncertain readings, not hides them");
}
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
assert.ok(!vch.reviewed, "Valens ch.1 is a draft — no second-reader mark it has not had");
assert.ok(vch.segments[0].source.includes("Περὶ τῆς τῶν ἀστέρων φύσεως"), "the chapter heading is the first segment");
assert.ok(vch.segments.some((s) => s.source.includes("παντεπόπτης Ἥλιος")), "the Sun portrait is in the Greek");
assert.ok(vch.segments.some((s) => s.english.includes("all-seeing Sun")), "and in the English");
let vq = 0;
for (const s of vch.segments) {
  assert.ok(/[Ͱ-Ͽἀ-῿]/.test(s.source), s.id + " source is Greek text");
  assert.ok(s.source.trim().length > 3 && s.english.trim().length > 3, s.id + " carries Greek + English");
  if (s.flags.join(" ").includes("[?]")) vq++;
}
assert.ok(vq >= 10, "uncertain readings are flagged, not hidden: " + vq + " segments carry [?]");
assert.ok(valens.blocker.includes("168"), "the remaining work is stated exactly");
const pollack = E.TRANSLATIONS.find((t) => t.id === "pollack-78-degrees");
assert.strictEqual(pollack.status, "excluded-by-rights", "modern copyrighted work excluded by rule");
console.log("editions.test.js OK");
