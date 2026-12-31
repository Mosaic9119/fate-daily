/* "What the traditions say" verification. Run: node traditions.test.js */
"use strict";
const deck = require("./deck.js");
const F = require("./traditions.js");
let failures = 0;
function ok(label, cond, extra) {
  if (!cond) failures++;
  console.log((cond ? "PASS" : "FAIL") + " " + label + (extra ? ": " + extra : ""));
}
ok("eight traditions", F.TRADITIONS.length === 8, F.TRADITIONS.map((t) => t.id).join(","));
const majors = deck.filter((c) => c.arcana === "Major");
ok("deck has 22 majors", majors.length === 22, majors.length);
let allCovered = true, allDistinct = true, allSubstantive = true, noFiller = true, noQuotes = true, noEmoji = true, minLen = Infinity;
for (const card of majors) {
  for (const reversed of [false, true]) {
    const lines = F.linesFor(card, reversed);
    if (!lines || lines.length !== 8) { allCovered = false; continue; }
    if (new Set(lines.map((l) => l.line)).size !== 8) allDistinct = false;
    for (const l of lines) {
      minLen = Math.min(minLen, l.line.length);
      if (l.line.length < 60) allSubstantive = false;
      if (/a turning in the matter at hand/i.test(l.line)) noFiller = false;
      if (/["“”]/.test(l.line)) noQuotes = false;
      if (/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(l.line)) noEmoji = false;
      if (!l.line.startsWith(l.name.split(" & ")[0].replace("Éliphas ", "").replace("Alejandro ", "").replace("Rachel ", "").replace("Pamela Colman ", "").split(" ")[0]) && !l.line.startsWith("Crowley") && !l.line.startsWith("Lévi") && !l.line.startsWith("Smith") && !l.line.startsWith("Waite") && !l.line.startsWith("Papus") && !l.line.startsWith("Etteilla") && !l.line.startsWith("Jodorowsky") && !l.line.startsWith("Pollack")) allSubstantive = false;
    }
    // upright and reversed lines must differ for every tradition
    const up = F.linesFor(card, false), rev = F.linesFor(card, true);
    for (let i = 0; i < 8; i++) if (up[i].line === rev[i].line) allDistinct = false;
  }
}
ok("all 22 majors x2 orientations: 8 lines each", allCovered);
ok("all lines distinct per card/orientation and across orientations", allDistinct);
ok("all lines substantive (>=60 chars, attributed)", allSubstantive, "min " + minLen);
ok("no filler line", noFiller);
ok("no fabricated quotes (no quote marks)", noQuotes);
ok("emoji-free lines", noEmoji);
const wands = deck.filter((c) => c.arcana === "Minor" && /Wands/.test(c.name));
ok("deck has 14 wands", wands.length === 14, wands.length);
let wandsCovered = true, wandsDistinct = true, wandsSubstantive = true, wandsMin = Infinity;
for (const card of wands) {
  for (const reversed of [false, true]) {
    const lines = F.linesFor(card, reversed);
    if (!lines || lines.length !== 8) { wandsCovered = false; continue; }
    if (new Set(lines.map((l) => l.line)).size !== 8) wandsDistinct = false;
    for (const l of lines) { wandsMin = Math.min(wandsMin, l.line.length); if (l.line.length < 60) wandsSubstantive = false; }
  }
  const up = F.linesFor(card, false), rev = F.linesFor(card, true);
  if (up && rev) for (let i = 0; i < 8; i++) if (up[i].line === rev[i].line) wandsDistinct = false;
}
ok("all 14 wands x2 orientations: 8 lines each", wandsCovered);
ok("wands lines distinct and substantive", wandsDistinct && wandsSubstantive, "min " + wandsMin);
const cups = deck.filter((c) => c.arcana === "Minor" && /Cups/.test(c.name));
ok("deck has 14 cups", cups.length === 14, cups.length);
let cupsCovered = true, cupsDistinct = true, cupsSubstantive = true, cupsMin = Infinity;
for (const card of cups) {
  for (const reversed of [false, true]) {
    const lines = F.linesFor(card, reversed);
    if (!lines || lines.length !== 8) { cupsCovered = false; continue; }
    if (new Set(lines.map((l) => l.line)).size !== 8) cupsDistinct = false;
    for (const l of lines) { cupsMin = Math.min(cupsMin, l.line.length); if (l.line.length < 60) cupsSubstantive = false; }
  }
  const up = F.linesFor(card, false), rev = F.linesFor(card, true);
  if (up && rev) for (let i = 0; i < 8; i++) if (up[i].line === rev[i].line) cupsDistinct = false;
}
ok("all 14 cups x2 orientations: 8 lines each", cupsCovered);
ok("cups lines distinct and substantive", cupsDistinct && cupsSubstantive, "min " + cupsMin);
const swords = deck.filter((c) => c.arcana === "Minor" && /Swords/.test(c.name));
ok("deck has 14 swords", swords.length === 14, swords.length);
let swordsCovered = true, swordsDistinct = true, swordsSubstantive = true, swordsMin = Infinity;
for (const card of swords) {
  for (const reversed of [false, true]) {
    const lines = F.linesFor(card, reversed);
    if (!lines || lines.length !== 8) { swordsCovered = false; continue; }
    if (new Set(lines.map((l) => l.line)).size !== 8) swordsDistinct = false;
    for (const l of lines) { swordsMin = Math.min(swordsMin, l.line.length); if (l.line.length < 60) swordsSubstantive = false; }
  }
  const up = F.linesFor(card, false), rev = F.linesFor(card, true);
  if (up && rev) for (let i = 0; i < 8; i++) if (up[i].line === rev[i].line) swordsDistinct = false;
}
ok("all 14 swords x2 orientations: 8 lines each", swordsCovered);
ok("swords lines distinct and substantive", swordsDistinct && swordsSubstantive, "min " + swordsMin);
const pentacles = deck.filter((c) => c.arcana === "Minor" && /Pentacles/.test(c.name));
ok("deck has 14 pentacles", pentacles.length === 14, pentacles.length);
let pentCovered = true, pentDistinct = true, pentSubstantive = true, pentMin = Infinity;
for (const card of pentacles) {
  for (const reversed of [false, true]) {
    const lines = F.linesFor(card, reversed);
    if (!lines || lines.length !== 8) { pentCovered = false; continue; }
    if (new Set(lines.map((l) => l.line)).size !== 8) pentDistinct = false;
    for (const l of lines) { pentMin = Math.min(pentMin, l.line.length); if (l.line.length < 60) pentSubstantive = false; }
  }
  const up = F.linesFor(card, false), rev = F.linesFor(card, true);
  if (up && rev) for (let i = 0; i < 8; i++) if (up[i].line === rev[i].line) pentDistinct = false;
}
ok("all 14 pentacles x2 orientations: 8 lines each", pentCovered);
ok("pentacles lines distinct and substantive", pentDistinct && pentSubstantive, "min " + pentMin);
ok("unknown/null card returns null", F.linesFor(null, false) === null && F.linesFor({ name: "Nope", arcana: "Major" }, false) === null);
console.log(failures ? ("FAILURES: " + failures) : "ALL PASS");
process.exit(failures ? 1 : 0);
