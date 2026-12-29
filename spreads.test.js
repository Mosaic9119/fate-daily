/* spreads.test.js — the Arcana spreads engine. */
"use strict";
const assert = require("assert");
const S = require("./spreads.js");
const Deck = require("./deck.js");

assert.strictEqual(Deck.length, 78, "the deck is complete: 78 cards");
assert.strictEqual(new Set(Deck.map((c) => c.id)).size, 78, "card IDs are unique 0..77");
assert.strictEqual(Deck[0].name, "The Fool");

const three = S.readSpread(Deck, "three-card", { question: "Should I take the role?", dayISO: "2026-12-28", person: "Alex" });
assert.strictEqual(three.cards.length, 3);
assert.deepStrictEqual(three.cards.map((c) => c.position), ["Situation", "Obstacle", "Counsel"]);
assert.strictEqual(new Set(three.cards.map((c) => c.cardId)).size, 3, "no duplicate cards in a spread");
assert.ok(three.cards.every((c) => c.meaning && c.meaning.length > 20), "every position carries the deck's own meaning");
assert.ok(three.council && three.council.masters.length === 8, "significator read by all eight masters");
assert.ok(three.demographics.summary.length > 10, "whole-spread pass present");

const cross = S.readSpread(Deck, "celtic-cross", { question: "What about the move?", dayISO: "2026-12-28", person: "Alex" });
assert.strictEqual(cross.cards.length, 10, "Celtic Cross draws ten");
assert.strictEqual(new Set(cross.cards.map((c) => c.cardId)).size, 10, "ten distinct cards");
assert.strictEqual(cross.cards[9].position, "Outcome");

/* Deterministic for the same seed; different questions differ. */
const again = S.readSpread(Deck, "three-card", { question: "Should I take the role?", dayISO: "2026-12-28", person: "Alex" });
assert.deepStrictEqual(again.cards.map((c) => c.cardId), three.cards.map((c) => c.cardId), "same seed, same spread");
const other = S.readSpread(Deck, "three-card", { question: "An entirely different question?", dayISO: "2026-12-28", person: "Alex" });
assert.notDeepStrictEqual(other.cards.map((c) => c.cardId), three.cards.map((c) => c.cardId), "different seed, different spread");

/* Marseille titles variant: trumps renamed, minors untouched, labelled. */
const m = S.readSpread(Deck, "celtic-cross", { question: "Q", dayISO: "2026-12-28", person: "A", variant: "marseille" });
for (const c of m.cards) {
  if (c.card.arcana === "Major") assert.strictEqual(c.displayName, S.MARSEILLE_TITLES[c.card.name]);
  else assert.strictEqual(c.displayName, c.card.name);
}
assert.strictEqual(S.MARSEILLE_TITLES["The Fool"], "Le Mat");
assert.strictEqual(Object.keys(S.MARSEILLE_TITLES).length, 22, "all 22 trumps have Marseille titles");
console.log("spreads.test.js OK");
