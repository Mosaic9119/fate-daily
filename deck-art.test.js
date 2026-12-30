/* Astra deck artwork mapping verification. Run: node deck-art.test.js
 * Every one of the 78 card ids must map (via card-art.js) to the exact
 * filename Astra's manifest assigns that id, the file must exist on disk
 * at that size, and the card back must exist the same way. */
"use strict";
const fs = require("fs");
const path = require("path");
const deck = require("./deck.js");
const Art = require("./card-art.js");
const DIR = path.join(__dirname, "assets", "deck", "astra");
const manifest = JSON.parse(fs.readFileSync(path.join(DIR, "manifest.json"), "utf8"));
let failures = 0;
function ok(label, cond, extra) {
  if (!cond) failures++;
  console.log((cond ? "PASS" : "FAIL") + " " + label + (extra ? ": " + extra : ""));
}

const byId = {};
let backEntry = null;
for (const e of manifest.artwork) {
  if (e.id === "back") backEntry = e; else byId[e.id] = e;
}
ok("manifest lists 78 faces + 1 back", Object.keys(byId).length === 78 && !!backEntry,
  Object.keys(byId).length + " faces");
ok("deck has 78 cards", deck.length === 78, deck.length);
ok("card-art maps exactly 78 files", Art.files.length === 78, Art.files.length);

let allMapped = true, allExist = true, allSized = true;
for (const card of deck) {
  const src = Art.face(card.id);
  const entry = byId[card.id];
  if (!src || !entry || !src.endsWith("/" + entry.filename)) { allMapped = false; continue; }
  const p = path.join(__dirname, src);
  if (!fs.existsSync(p)) { allExist = false; continue; }
  if (fs.statSync(p).size !== entry.bytes) allSized = false;
}
ok("every card id maps to its manifest filename", allMapped);
ok("every mapped artwork file exists on disk", allExist);
ok("every artwork file matches its manifest byte size", allSized);

const backPath = path.join(__dirname, Art.back);
ok("card back maps to the manifest back file", !!backEntry && Art.back.endsWith("/" + backEntry.filename), Art.back);
ok("card back exists on disk at manifest size",
  fs.existsSync(backPath) && fs.statSync(backPath).size === backEntry.bytes);
ok("no Otzar proof image is referenced as deck art",
  !Art.files.some((f) => /otzar|proof/i.test(f)) && !/otzar|proof/i.test(Art.back));

console.log(failures ? "\n" + failures + " FAILURE(S)" : "\nALL DECK-ART CHECKS PASS");
process.exit(failures ? 1 : 0);
