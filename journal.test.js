/* journal.test.js — Book of Fate store + reading snapshots. */
"use strict";
const assert = require("assert");
const J = require("./journal.js");

function fakeStorage() {
  const m = {};
  return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, _m: m };
}

const store = J.createStore(fakeStorage());
assert.strictEqual(store.count(), 0);
const e1 = J.manualEntry("First", "body one", "2026-12-28T10:00:00.000Z");
store.add(e1);
assert.strictEqual(store.count(), 1);
assert.strictEqual(store.get(e1.id).title, "First");
store.update(e1.id, { note: "my note" });
assert.strictEqual(store.get(e1.id).note, "my note");

const reading = {
  sign: "scorpio", question: "Will they return?", person: "",
  masters: [{ name: "Valens", work: "Anthology", source: "Anthology, Book IV, chapter 11", reading: "Valens body." }],
  tarot: { card: "The Fool", reversed: false, masters: [{ name: "Etteilla", work: "Manière", reading: "Etteilla body." }] }
};
const snap = J.entryFromReading(reading, "2026-12-28T11:00:00.000Z");
assert.strictEqual(snap.kind, "council");
assert.ok(snap.title.includes("Scorpio"));
assert.ok(snap.body.includes("Valens body.") && snap.body.includes("Etteilla body."));
assert.ok(snap.body.includes("Will they return?"));
assert.ok(snap.body.includes("Anthology, Book IV, chapter 11"), "source rides into the journal");
store.add(snap);
assert.strictEqual(store.list()[0].id, snap.id, "newest first");
store.remove(e1.id);
assert.strictEqual(store.count(), 1);
assert.strictEqual(store.get("missing"), null);

/* Corrupt storage reads as an empty journal, never a crash. */
const bad = J.createStore({ getItem: () => "{oops", setItem: () => {} });
assert.deepStrictEqual(bad.list(), []);
console.log("journal.test.js OK");

/* Export: JSON round-trips; text carries titles, bodies and notes. */
const exported = JSON.parse(J.exportEntries(store.list(), "json"));
assert.strictEqual(exported.entries.length, 1);
assert.strictEqual(exported.entries[0].title, snap.title);
const txt = J.exportEntries(store.list(), "text");
assert.ok(txt.includes("Valens body.") && txt.includes(snap.title));
console.log("journal.test.js export OK");
