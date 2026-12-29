/* Tarot Greats verification. Run: node tarot-greats.test.js */
"use strict";
const deck = require("./deck.js");
const T = require("./tarot-greats.js");
let failures = 0;
function ok(label, cond, extra) {
  if (!cond) failures++;
  console.log((cond ? "PASS" : "FAIL") + " " + label + (extra ? ": " + extra : ""));
}
const IDS = ["etteilla", "levi", "papus", "waite", "smith", "crowley", "jodorowsky", "pollack"];
ok("deck has 78 cards", deck.length === 78, deck.length);
ok("eight masters in order",
  JSON.stringify(T.MASTERS.map((m) => m.id)) === JSON.stringify(IDS),
  T.MASTERS.map((m) => m.name).join(", "));

// Every card, both orientations: 8 distinct substantive readings.
let allDistinct = true, allLong = true, noQuotes = true, noEmoji = true,
  tonesBounded = true, minLen = Infinity, doctrineHits = 0, doctrineTotal = 0;
const DOCTRINE = {
  etteilla: /Etteilla|fortune|event/i, levi: /Lévi|Tree of Life|letter/i,
  papus: /Papus|Thoth|initiat/i, waite: /Waite/, smith: /Smith|picture/,
  crowley: /Thoth|Crowley/, jodorowsky: /Jodorowsky|unconscious/,
  pollack: /Pollack|archetype|story/
};
for (const card of deck) {
  for (const reversed of [false, true]) {
    const r = T.interpret(card, { reversed, dayISO: "2026-12-21", person: "Mosaic",
      question: "What about 2027?" });
    if (r.masters.length !== 8) allDistinct = false;
    if (new Set(r.masters.map((m) => m.reading)).size !== 8) allDistinct = false;
    for (const m of r.masters) {
      minLen = Math.min(minLen, m.reading.length);
      if (m.reading.length <= 300) allLong = false;
      if (/["“”]/.test(m.reading)) noQuotes = false;
      if (/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(m.reading)) noEmoji = false;
      if (m.tone < -2.5 || m.tone > 2.5) tonesBounded = false;
      doctrineTotal++;
      if (DOCTRINE[m.id].test(m.reading)) doctrineHits++;
    }
  }
}
ok("all 78x2: eight distinct readings", allDistinct);
ok("all readings substantive (>300 chars)", allLong, "min " + minLen);
ok("no fabricated quotes (no quote marks)", noQuotes);
ok("emoji-free readings", noEmoji);
ok("tones bounded -2.5..2.5", tonesBounded);
ok("each master cites own doctrine", doctrineHits === doctrineTotal,
  doctrineHits + "/" + doctrineTotal);

// Majors carry Golden Dawn correspondences.
let majorsOk = true;
for (const card of deck.filter((c) => c.arcana === "Major")) {
  const c = T.correspondences(card);
  if (!c.hebrewLetter || !c.attribution || !c.thothTitle) majorsOk = false;
}
ok("22 majors: Hebrew letter + attribution + Thoth title", majorsOk);
const star = T.correspondences(deck.find((c) => c.name === "The Star"));
ok("Star = Tzaddi / Aquarius", star.hebrewLetter === "Tzaddi" && star.attribution === "Aquarius",
  star.summary);
const fool = T.correspondences(deck[0]);
ok("Fool = Aleph / Air", fool.hebrewLetter === "Aleph" && fool.attribution === "Air");

// Minors: element, sephirah; pips 2-10 decans; Thoth titles.
let minorsOk = true, decansOk = true;
for (const card of deck.filter((c) => c.arcana === "Minor")) {
  const c = T.correspondences(card);
  if (!c.element || !c.sephirah || !c.thothTitle) minorsOk = false;
  const rank = card.name.split(" ")[0];
  if (!["Ace", "Page", "Knight", "Queen", "King"].includes(rank) &&
      (!c.decanPlanet || !c.decanSign)) decansOk = false;
}
ok("56 minors: element + sephirah + Thoth title", minorsOk);
ok("pip cards 2-10 carry decan planet/sign", decansOk);
const twoW = T.correspondences(deck.find((c) => c.name === "Two of Wands"));
ok("Two of Wands = Mars in Aries / Dominion",
  twoW.decanPlanet === "Mars" && twoW.decanSign === "Aries" && twoW.thothTitle === "Dominion",
  twoW.summary);

// Reversed handled: readings and tones change; hard card softens, good card dims.
const sun = deck.find((c) => c.name === "The Sun");
const tower = deck.find((c) => c.name === "The Tower");
const sunUp = T.interpret(sun, {}), sunRev = T.interpret(sun, { reversed: true });
const towerUp = T.interpret(tower, {}), towerRev = T.interpret(tower, { reversed: true });
ok("reversed readings differ from upright",
  sunUp.masters.every((m, i) => m.reading !== sunRev.masters[i].reading));
ok("Sun upright consensus > Sun reversed", sunUp.consensus.average > sunRev.consensus.average,
  sunUp.consensus.average + " vs " + sunRev.consensus.average);
ok("Tower upright is severe/difficult", towerUp.consensus.average < -0.7,
  towerUp.consensus.average);
ok("Tower reversed softens", towerRev.consensus.average > towerUp.consensus.average,
  towerRev.consensus.average + " vs " + towerUp.consensus.average);
ok("Jodorowsky never severe (healing frame)",
  deck.every((card) => [false, true].every((rev) =>
    T.interpret(card, { reversed: rev }).masters
      .find((m) => m.id === "jodorowsky").tone > -1.4)));
ok("masters can split (Tower spread > 0.9)", towerUp.consensus.spread > 0.9,
  towerUp.consensus.spread + " " + towerUp.consensus.verdict);

// Determinism per card+day+person; variation across day/person.
const a = T.interpret(sun, { dayISO: "2026-12-21", person: "Mosaic" });
const b = T.interpret(sun, { dayISO: "2026-12-21", person: "Mosaic" });
ok("deterministic same card/day/person",
  JSON.stringify(a) === JSON.stringify(b));
const c2 = T.interpret(sun, { dayISO: "2026-12-22", person: "Mosaic" });
ok("day changes reading", a.masters[0].reading !== c2.masters[0].reading ||
  a.consensus.average !== c2.consensus.average);
ok("consensus names extremes",
  a.masters.some((m) => m.name === a.consensus.mostFavourable) &&
  a.masters.some((m) => m.name === a.consensus.mostCautious));
ok("consensus summary substantive", a.consensus.summary.length > 120, a.consensus.summary);

// Deterministic pull.
const p1 = T.pull(deck, "2026-12-21", "Mosaic");
const p2 = T.pull(deck, "2026-12-21", "Mosaic");
ok("pull deterministic", p1.card.name === p2.card.name && p1.reversed === p2.reversed,
  p1.card.name + (p1.reversed ? " reversed" : ""));
const pulls = new Set();
for (let d = 1; d <= 28; d++) pulls.add(T.pull(deck, "2027-01-" + String(d).padStart(2, "0"), "Mosaic").card.name);
ok("pull varies across days", pulls.size > 10, pulls.size + " distinct in 28 days");

// Unknown card rejected.
let threw = false;
try { T.interpret({ name: "The Banana" }, {}); } catch (e) { threw = true; }
ok("unknown card throws", threw);

console.log(failures ? "\n" + failures + " FAILURES" : "\nALL PASS");
process.exit(failures ? 1 : 0);
